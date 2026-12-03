import { randomUUID } from "node:crypto"
import { readdir } from "node:fs/promises"
import { atomicWriteJson, deleteFileIfExists, fileExists, readJsonFile, resolveSafePath, StorageConflictError, StorageNotFoundError } from "../store.js"
import { type Connection, ConnectionSchema, type CreateConnectionInput, type UpdateConnectionInput } from "../types/connection.js"
import { assertSafeId, getConnectionsDir } from "../utils/paths.js"

export class ConnectionsResource {
  private getFilePath(id: string): string {
    const safeId = assertSafeId(id, "connectionId")
    return resolveSafePath(getConnectionsDir(), `${safeId}.json`)
  }

  public async create(input: CreateConnectionInput): Promise<Connection> {
    const id = input.id ? assertSafeId(input.id, "connectionId") : randomUUID()
    const filePath = this.getFilePath(id)

    const exists = await fileExists(filePath)
    if (exists) throw new StorageConflictError(`Connection "${id}" already exists`)

    const now = new Date().toISOString()
    const connection = ConnectionSchema.parse({ id, name: input.name, host: input.host, port: input.port ?? 22, username: input.username, region: input.region ?? "", authMethod: "private_key", sshKeyId: assertSafeId(input.sshKeyId, "sshKeyId"), passphraseRequired: input.passphraseRequired ?? false, hostVerification: { strictHostKeyChecking: true }, createdAt: now, updatedAt: now })

    await atomicWriteJson(filePath, connection)
    return connection
  }

  public async get(id: string): Promise<Connection | null> {
    return readJsonFile(this.getFilePath(id), ConnectionSchema)
  }

  public async list(): Promise<Connection[]> {
    const dir = getConnectionsDir()
    let entries: string[]
    try {
      entries = await readdir(dir)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return []
      throw err
    }

    const connections: Connection[] = []
    for (const entry of entries) {
      if (!entry.endsWith(".json")) continue
      const conn = await readJsonFile(resolveSafePath(dir, entry), ConnectionSchema)
      if (conn) connections.push(conn)
    }
    return connections
  }

  public async update(id: string, patch: UpdateConnectionInput): Promise<Connection> {
    const filePath = this.getFilePath(id)
    const existing: Record<string, unknown> | null = await readJsonFile(filePath)
    if (!existing) throw new StorageNotFoundError("Connection", id)

    const updated = ConnectionSchema.parse({ ...existing, ...patch, sshKeyId: patch.sshKeyId ? assertSafeId(patch.sshKeyId, "sshKeyId") : existing.sshKeyId, id: existing.id, authMethod: "private_key", hostVerification: { strictHostKeyChecking: true }, createdAt: existing.createdAt, updatedAt: new Date().toISOString() })

    await atomicWriteJson(filePath, updated)
    return updated
  }

  public async delete(id: string): Promise<boolean> {
    return deleteFileIfExists(this.getFilePath(id))
  }
}

export const connections = new ConnectionsResource()
