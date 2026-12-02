import { randomUUID } from "node:crypto"
import { readdir, readFile, rm, stat } from "node:fs/promises"
import { readJsonFile, resolveSafePath, StorageConflictError, StorageNotFoundError } from "../store.js"
import { type ImportSshKeyInput, type PublicSshKeyMetadata, type SshKeyMetadata, SshKeyMetadataSchema } from "../types/ssh-key.js"
import { atomicWriteFile, atomicWriteJson } from "../utils/atomic-write.js"
import { assertSafeId, getSshDir, getSshKeyDir } from "../utils/paths.js"

export function toPublicSshKeyMetadata(meta: SshKeyMetadata): PublicSshKeyMetadata {
  return { id: meta.id, name: meta.name, hasPublicKey: Boolean(meta.publicKeyPath), algorithm: meta.algorithm, fingerprint: meta.fingerprint, passphraseRequired: meta.passphraseRequired, createdAt: meta.createdAt }
}

export class SshKeysResource {
  private getKeyDir(keyId: string): string {
    return getSshKeyDir(keyId)
  }

  public async importKey(input: ImportSshKeyInput): Promise<PublicSshKeyMetadata> {
    const id = input.id ? assertSafeId(input.id, "keyId") : randomUUID()
    const keyDir = this.getKeyDir(id)

    try {
      await stat(keyDir)
      throw new StorageConflictError(`SSH key "${id}" already exists`)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err
    }

    const privateKeyPath = resolveSafePath(keyDir, "id_ed25519")
    const knownHostsPath = resolveSafePath(keyDir, "known_hosts")
    const publicKeyPath = input.publicKey ? resolveSafePath(keyDir, "id_ed25519.pub") : undefined

    await atomicWriteFile(privateKeyPath, input.privateKey, { mode: 0o600, dirMode: 0o700 })
    if (publicKeyPath && input.publicKey) await atomicWriteFile(publicKeyPath, input.publicKey, { mode: 0o644, dirMode: 0o700 })
    await atomicWriteFile(knownHostsPath, input.knownHosts ?? "", { mode: 0o644, dirMode: 0o700 })

    const metadata = SshKeyMetadataSchema.parse({ id, name: input.name, privateKeyPath, ...(publicKeyPath ? { publicKeyPath } : {}), knownHostsPath, algorithm: input.algorithm, fingerprint: input.fingerprint, passphraseRequired: input.passphraseRequired ?? false, createdAt: new Date().toISOString() })
    await atomicWriteJson(resolveSafePath(keyDir, "metadata.json"), metadata, { mode: 0o600, dirMode: 0o700 })
    return toPublicSshKeyMetadata(metadata)
  }

  public async getMetadata(keyId: string): Promise<SshKeyMetadata | null> {
    const keyDir = this.getKeyDir(keyId)
    return readJsonFile(resolveSafePath(keyDir, "metadata.json"), SshKeyMetadataSchema)
  }

  public async getPublicMetadata(keyId: string): Promise<PublicSshKeyMetadata | null> {
    const meta = await this.getMetadata(keyId)
    return meta ? toPublicSshKeyMetadata(meta) : null
  }

  public async listPublicMetadata(): Promise<PublicSshKeyMetadata[]> {
    const dir = getSshDir()
    let entries: string[]
    try {
      entries = await readdir(dir)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return []
      throw err
    }

    const results: PublicSshKeyMetadata[] = []
    for (const entry of entries) {
      const meta = await this.getMetadata(entry)
      if (meta) results.push(toPublicSshKeyMetadata(meta))
    }
    return results
  }

  public async delete(keyId: string): Promise<boolean> {
    const keyDir = this.getKeyDir(keyId)
    try {
      await stat(keyDir)
      await rm(keyDir, { recursive: true, force: true })
      return true
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return false
      throw err
    }
  }

  public async getKnownHosts(keyId: string): Promise<string | null> {
    const keyDir = this.getKeyDir(keyId)
    try {
      return await readFile(resolveSafePath(keyDir, "known_hosts"), "utf8")
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null
      throw err
    }
  }

  /**
   * Stores initial verified host-key data. Never automatically overwrites an
   * existing known_hosts entry if the server fingerprint has changed.
   */
  public async saveKnownHosts(keyId: string, content: string): Promise<void> {
    const keyDir = this.getKeyDir(keyId)
    const meta = await this.getMetadata(keyId)
    if (!meta) throw new StorageNotFoundError("SSH key", keyId)

    const existing = await this.getKnownHosts(keyId)
    if (existing && existing.trim().length > 0 && existing.trim() !== content.trim()) throw new StorageConflictError(`Refusing to overwrite existing known_hosts for "${keyId}": server fingerprint changed`)

    await atomicWriteFile(resolveSafePath(keyDir, "known_hosts"), content, { mode: 0o644, dirMode: 0o700 })
  }
}

export const sshKeys = new SshKeysResource()
