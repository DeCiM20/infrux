import { connections, deployments, StorageNotFoundError, sshKeys } from "@infrux/storage"
import { ssh } from "../../services/ssh.js"
import type { Context } from "../../trpc.js"
import type { AddServerInput, ConnectionStatusInput, DisconnectServerInput, RemoveServerInput, TestConnectionInput, UpdateServerInput } from "./schema.js"

export const add = async ({ input }: { ctx: Context; input: AddServerInput }) => {
  const sshKey = await sshKeys.importKey({ name: `${input.name}-key`, privateKey: input.privateKey, publicKey: input.publicKey, knownHosts: input.knownHosts, passphraseRequired: input.passphraseRequired })
  const connection = await connections.create({ name: input.name, host: input.host, port: input.port, username: input.username, region: input.region, sshKeyId: sshKey.id, passphraseRequired: input.passphraseRequired })

  if (!input.verifyConnection) {
    console.info(`[instance] add cid=${connection.id} name="${input.name}" host=${input.host}:${input.port} username=${input.username} verify=false`)
    return { connection, sshKey, verified: false }
  }

  try {
    const res = await ssh.exec(connection.id, "uname -sr", { passphrase: input.passphrase })
    if (res.exitCode !== 0) throw new Error(res.stderr || "SSH verification failed")
    console.info(`[instance] add cid=${connection.id} name="${input.name}" host=${input.host}:${input.port} username=${input.username} verify=true`)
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

export const status = async ({ input }: { ctx: Context; input: ConnectionStatusInput }) => {
  const conn = await connections.get(input.cid)
  if (!conn) throw new StorageNotFoundError("Connection", input.cid)
  return { connected: ssh.isConnected(input.cid) }
}

export const update = async ({ input }: { ctx: Context; input: UpdateServerInput }) => {
  const existing = await connections.get(input.cid)
  if (!existing) throw new StorageNotFoundError("Connection", input.cid)

  const targetChanged = existing.host !== input.host || existing.port !== input.port || existing.username !== input.username
  const updated = await connections.update(input.cid, { name: input.name, host: input.host, port: input.port, username: input.username, region: input.region })

  if (targetChanged) ssh.disconnect(input.cid)
  console.info(`[instance] update cid=${input.cid} name="${input.name}" host=${input.host}:${input.port} username=${input.username}`)

  return updated
}

export const test = async ({ input }: { ctx: Context; input: TestConnectionInput }) => {
  const conn = await connections.get(input.cid)
  if (!conn) throw new StorageNotFoundError("Connection", input.cid)

  const hasOverrides = (input.host && input.host !== conn.host) || (input.port && input.port !== conn.port) || (input.username && input.username !== conn.username)
  const startedAt = Date.now()
  const res = hasOverrides ? await ssh.probe(input.cid, "uname -sr", { host: input.host, port: input.port, username: input.username, passphrase: input.passphrase }) : await ssh.exec(input.cid, "uname -sr", { passphrase: input.passphrase })

  if (res.exitCode !== 0) throw new Error(res.stderr || "SSH connection test failed")
  const latencyMs = Date.now() - startedAt
  console.info(`[instance] test cid=${input.cid} latencyMs=${latencyMs}`)
  return { ok: true, system: res.stdout.trim(), latencyMs, connected: ssh.isConnected(input.cid) }
}

export const disconnect = async ({ input }: { ctx: Context; input: DisconnectServerInput }) => {
  const conn = await connections.get(input.cid)
  if (!conn) throw new StorageNotFoundError("Connection", input.cid)

  ssh.disconnect(input.cid)
  console.info(`[instance] disconnect cid=${input.cid}`)
  return { disconnected: true }
}

export const remove = async ({ input }: { ctx: Context; input: RemoveServerInput }) => {
  const conn = await connections.get(input.cid)
  if (!conn) throw new StorageNotFoundError("Connection", input.cid)

  ssh.disconnect(input.cid)
  await Promise.all([connections.delete(input.cid), deployments.deleteForConnection(input.cid)])

  if (input.key) await sshKeys.delete(conn.sshKeyId)
  console.info(`[instance] remove cid=${input.cid} deleteKey=${Boolean(input.key)}`)

  return { deleted: true }
}
