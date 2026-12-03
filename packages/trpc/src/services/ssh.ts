import { readFile } from "node:fs/promises"
import { connections, StorageNotFoundError, sshKeys } from "@servix/storage"
import { Client, type ClientChannel } from "ssh2"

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
const MAX_ACTIVE_SHELLS = 5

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
  private readonly activeShells = new Map<string, number>()

  private resetIdleTimer(connectionId: string, client: Client): void {
    const entry = this.pool.get(connectionId)
    if (entry) clearTimeout(entry.idleTimer)

    const idleTimer = setTimeout(() => {
      if ((this.activeShells.get(connectionId) ?? 0) > 0) {
        this.resetIdleTimer(connectionId, client)
        return
      }
      this.disconnect(connectionId)
    }, IDLE_TIMEOUT_MS)
    idleTimer.unref?.()

    this.pool.set(connectionId, { client, idleTimer })
  }

  private trackShellStream(connectionId: string, client: Client, stream: ClientChannel, label: string): ClientChannel {
    const nextCount = (this.activeShells.get(connectionId) ?? 0) + 1
    this.activeShells.set(connectionId, nextCount)
    console.info(`[ssh] shell opened cid=${connectionId} ${label} active=${nextCount}`)
    stream.once("close", () => {
      const next = Math.max(0, (this.activeShells.get(connectionId) ?? 1) - 1)
      if (next === 0) this.activeShells.delete(connectionId)
      else this.activeShells.set(connectionId, next)
      console.info(`[ssh] shell closed cid=${connectionId} ${label} active=${next}`)
      if (this.pool.get(connectionId)?.client === client) this.resetIdleTimer(connectionId, client)
    })
    return stream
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
    console.info(`[ssh] connecting cid=${connectionId} target=${conn.username}@${conn.host}:${conn.port}`)
    try {
      const client = await this.openClient({
        host: conn.host,
        port: conn.port,
        username: conn.username,
        privateKey,
        knownHosts,
        passphrase,
        onClose: closedClient => {
          const entry = this.pool.get(connectionId)
          if (entry?.client === closedClient) {
            clearTimeout(entry.idleTimer)
            this.pool.delete(connectionId)
            console.info(`[ssh] connection closed cid=${connectionId}`)
          }
        },
      })
      console.info(`[ssh] connected cid=${connectionId}`)
      return client
    } catch (err) {
      console.error(`[ssh] connection error cid=${connectionId}: ${err instanceof Error ? err.message : String(err)}`)
      throw err
    }
  }

  private runCommand(client: Client, command: string, timeoutMs: number, stdin?: string, connectionId = "probe"): Promise<SshExecResult> {
    return new Promise<SshExecResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        console.warn(`[ssh] command timed out cid=${connectionId} after ${timeoutMs}ms`)
        reject(new Error(`SSH command timed out after ${timeoutMs}ms`))
      }, timeoutMs)

      client.exec(command, (err, stream) => {
        if (err) {
          clearTimeout(timer)
          console.error(`[ssh] exec error cid=${connectionId}: ${err.message}`)
          if (/channel open failure|not connected/i.test(err.message) && connectionId !== "probe" && (this.activeShells.get(connectionId) ?? 0) === 0) {
            console.warn(`[ssh] evicting saturated/stale connection cid=${connectionId}`)
            this.disconnect(connectionId)
          }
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
          if (exitCode !== 0 && exitCode !== null) {
            console.warn(`[ssh] command exited cid=${connectionId} code=${exitCode}`)
          }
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
    return this.runCommand(client, command, options.timeoutMs ?? DEFAULT_EXEC_TIMEOUT_MS, options.stdin, connectionId)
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

  private assertShellCapacity(connectionId: string): void {
    if ((this.activeShells.get(connectionId) ?? 0) >= MAX_ACTIVE_SHELLS) {
      console.warn(`[ssh] max shells (${MAX_ACTIVE_SHELLS}) reached cid=${connectionId}`)
      throw new Error(`Maximum of ${MAX_ACTIVE_SHELLS} concurrent terminal sessions reached for this server.`)
    }
  }

  public async openShell(connectionId: string, options: { cols?: number; rows?: number; passphrase?: string } = {}): Promise<ClientChannel> {
    this.assertShellCapacity(connectionId)
    const client = await this.getClient(connectionId, options.passphrase)
    return new Promise<ClientChannel>((resolve, reject) => {
      client.shell({ term: "xterm-256color", cols: options.cols ?? 80, rows: options.rows ?? 24 }, (err, stream) => {
        if (err) {
          console.error(`[ssh] openShell error cid=${connectionId}: ${err.message}`)
          reject(err)
          return
        }
        resolve(this.trackShellStream(connectionId, client, stream, "type=host"))
      })
    })
  }

  public async openContainerShell(connectionId: string, containerId: string, options: { cols?: number; rows?: number; passphrase?: string } = {}): Promise<ClientChannel> {
    if (!/^[a-zA-Z0-9_.-]+$/.test(containerId)) throw new Error(`Invalid container ID: "${containerId}"`)
    this.assertShellCapacity(connectionId)
    const client = await this.getClient(connectionId, options.passphrase)
    const cmd = `docker exec -it "${containerId}" /bin/sh -c 'command -v bash >/dev/null 2>&1 && exec bash || exec sh'`
    return new Promise<ClientChannel>((resolve, reject) => {
      client.exec(cmd, { pty: { term: "xterm-256color", cols: options.cols ?? 80, rows: options.rows ?? 24 } }, (err, stream) => {
        if (err) {
          console.error(`[ssh] openContainerShell error cid=${connectionId} container=${containerId}: ${err.message}`)
          reject(err)
          return
        }
        resolve(this.trackShellStream(connectionId, client, stream, `type=container container=${containerId}`))
      })
    })
  }

  public disconnect(connectionId: string): void {
    const entry = this.pool.get(connectionId)
    if (!entry) return
    console.info(`[ssh] disconnecting cid=${connectionId}`)
    clearTimeout(entry.idleTimer)
    this.pool.delete(connectionId)
    entry.client.end()
  }

  public disconnectAll(): void {
    for (const id of this.pool.keys()) this.disconnect(id)
  }
}

export const ssh = new SshService()
