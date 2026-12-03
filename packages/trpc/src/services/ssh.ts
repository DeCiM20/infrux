import { readFile } from "node:fs/promises"
import { connections, StorageNotFoundError, sshKeys } from "@servix/storage"
import { Client } from "ssh2"

export interface SshExecOptions {
  passphrase?: string
  timeoutMs?: number
  stdin?: string
}

export interface SshExecResult {
  stdout: string
  stderr: string
  exitCode: number | null
}

interface PooledConnection {
  client: Client
  idleTimer: ReturnType<typeof setTimeout>
}

const IDLE_TIMEOUT_MS = 60_000
const DEFAULT_EXEC_TIMEOUT_MS = 10_000

function verifyHostKey(knownHostsContent: string | null, presentedKey: Buffer): boolean {
  if (!knownHostsContent) return false
  if(knownHostsContent.trim() === "") return false

  const presentedBase64 = presentedKey.toString("base64")
  const lines = knownHostsContent.split(/\r?\n/)

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue
    const parts = trimmed.split(/\s+/)
    // Standard known_hosts format: <host> <key-type> <base64-key> [comment]
    if (parts.length >= 3 && parts[2] === presentedBase64) return true
  }

  return false
}

export class SshService {
  private readonly pool = new Map<string, PooledConnection>()
  private readonly connecting = new Map<string, Promise<Client>>()

  private resetIdleTimer(connectionId: string, client: Client): void {
    const entry = this.pool.get(connectionId)
    if (entry) clearTimeout(entry.idleTimer)

    const idleTimer = setTimeout(() => this.disconnect(connectionId), IDLE_TIMEOUT_MS)
    idleTimer.unref?.()

    this.pool.set(connectionId, { client, idleTimer })
  }

  private async getClient(connectionId: string, passphrase?: string): Promise<Client> {
    const existing = this.pool.get(connectionId)
    if (existing) {
      this.resetIdleTimer(connectionId, existing.client)
      return existing.client
    }

    const inFlight = this.connecting.get(connectionId)
    if (inFlight) return inFlight

    const connectPromise = this.createConnection(connectionId, passphrase)
    this.connecting.set(connectionId, connectPromise)

    try {
      const client = await connectPromise
      this.resetIdleTimer(connectionId, client)
      return client
    } finally {
      this.connecting.delete(connectionId)
    }
  }

  private async loadCredentials(connectionId: string, passphrase?: string) {
    const conn = await connections.get(connectionId)
    if (!conn) throw new StorageNotFoundError("Connection", connectionId)

    const keyMeta = await sshKeys.getMetadata(conn.sshKeyId)
    if (!keyMeta) throw new StorageNotFoundError("SSH key", conn.sshKeyId)

    if (conn.passphraseRequired && !passphrase) throw new Error(`Passphrase is required for connection "${connectionId}"`)

    const [privateKey, knownHosts] = await Promise.all([readFile(keyMeta.privateKeyPath, "utf8"), sshKeys.getKnownHosts(conn.sshKeyId)])
    return { conn, privateKey, knownHosts }
  }

  private openClient(params: { host: string; port: number; username: string; privateKey: string; knownHosts: string | null; passphrase?: string; onClose?: (client: Client) => void }): Promise<Client> {
    return new Promise<Client>((resolve, reject) => {
      const client = new Client()
      const handleClose = () => params.onClose?.(client)

      client.on("close", handleClose)
      client.on("end", handleClose)
      client.once("ready", () => resolve(client))
      client.once("error", err => {
        handleClose()
        reject(err)
      })

      client.connect({ host: params.host, port: params.port, username: params.username, privateKey: params.privateKey, passphrase: params.passphrase, readyTimeout: DEFAULT_EXEC_TIMEOUT_MS, keepaliveInterval: 15_000, hostVerifier: (key: Buffer) => verifyHostKey(params.knownHosts, key) })
    })
  }

  private async createConnection(connectionId: string, passphrase?: string): Promise<Client> {
    const { conn, privateKey, knownHosts } = await this.loadCredentials(connectionId, passphrase)
    return this.openClient({
      host: conn.host,
      port: conn.port,
      username: conn.username,
      privateKey,
      knownHosts,
      passphrase,
      onClose: client => {
        const entry = this.pool.get(connectionId)
        if (entry?.client === client) {
          clearTimeout(entry.idleTimer)
          this.pool.delete(connectionId)
        }
      },
    })
  }

  private runCommand(client: Client, command: string, timeoutMs: number, stdin?: string): Promise<SshExecResult> {
    return new Promise<SshExecResult>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`SSH command timed out after ${timeoutMs}ms`)), timeoutMs)

      client.exec(command, (err, stream) => {
        if (err) {
          clearTimeout(timer)
          reject(err)
          return
        }

        let stdout = ""
        let stderr = ""
        let exitCode: number | null = null

        stream.on("data", (chunk: Buffer) => (stdout += chunk.toString("utf8")))
        stream.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString("utf8")))
        stream.on("exit", (code: number | null) => (exitCode = code))
        stream.on("close", () => {
          clearTimeout(timer)
          resolve({ stdout, stderr, exitCode })
        })

        if (stdin !== undefined) {
          stream.write(stdin)
          stream.end()
        }
      })
    })
  }

  public isConnected(connectionId: string): boolean {
    return this.pool.has(connectionId)
  }

  public async exec(connectionId: string, command: string, options: SshExecOptions = {}): Promise<SshExecResult> {
    const client = await this.getClient(connectionId, options.passphrase)
    return this.runCommand(client, command, options.timeoutMs ?? DEFAULT_EXEC_TIMEOUT_MS, options.stdin)
  }

  public async probe(connectionId: string, command: string, override: { host?: string; port?: number; username?: string; passphrase?: string; timeoutMs?: number } = {}): Promise<SshExecResult> {
    const { conn, privateKey, knownHosts } = await this.loadCredentials(connectionId, override.passphrase)
    const client = await this.openClient({ host: override.host ?? conn.host, port: override.port ?? conn.port, username: override.username ?? conn.username, privateKey, knownHosts, passphrase: override.passphrase })

    try {
      return await this.runCommand(client, command, override.timeoutMs ?? DEFAULT_EXEC_TIMEOUT_MS)
    } finally {
      client.end()
    }
  }

  public disconnect(connectionId: string): void {
    const entry = this.pool.get(connectionId)
    if (!entry) return
    clearTimeout(entry.idleTimer)
    this.pool.delete(connectionId)
    entry.client.end()
  }

  public disconnectAll(): void {
    for (const id of this.pool.keys()) this.disconnect(id)
  }
}

export const ssh = new SshService()
