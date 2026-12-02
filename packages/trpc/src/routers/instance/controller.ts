import { connections, StorageNotFoundError, sshKeys } from "@servix/storage"
import { ssh } from "../../services/ssh.js"
import type { Context } from "../../trpc.js"
import type { AddServerInput, RemoveServerInput, TestConnectionInput } from "./schema.js"

export const add = async ({ input }: { ctx: Context; input: AddServerInput }) => {
  const sshKey = await sshKeys.importKey({ name: `${input.name}-key`, privateKey: input.privateKey, publicKey: input.publicKey, knownHosts: input.knownHosts, passphraseRequired: input.passphraseRequired })
  const connection = await connections.create({ name: input.name, host: input.host, port: input.port, username: input.username, sshKeyId: sshKey.id, passphraseRequired: input.passphraseRequired })

  if (!input.verifyConnection) return { connection, sshKey, verified: false }

  try {
    const res = await ssh.exec(connection.id, "uname -sr", { passphrase: input.passphrase })
    if (res.exitCode !== 0) throw new Error(res.stderr || "SSH verification failed")
    return { connection, sshKey, verified: true, system: res.stdout.trim() }
  } catch (err) {
    ssh.disconnect(connection.id)
    await connections.delete(connection.id)
    await sshKeys.delete(sshKey.id)
    throw err
  }
}

export const list = async () => {
  return connections.list()
}

export const test = async ({ input }: { ctx: Context; input: TestConnectionInput }) => {
  const res = await ssh.exec(input.cid, "uname -sr", { passphrase: input.passphrase })
  if (res.exitCode !== 0) throw new Error(res.stderr || "SSH connection test failed")
  return { ok: true, system: res.stdout.trim() }
}

export const remove = async ({ input }: { ctx: Context; input: RemoveServerInput }) => {
  const conn = await connections.get(input.cid)
  if (!conn) throw new StorageNotFoundError("Connection", input.cid)

  ssh.disconnect(input.cid)
  await connections.delete(input.cid)

  if (input.key) await sshKeys.delete(conn.sshKeyId)

  return { deleted: true }
}
