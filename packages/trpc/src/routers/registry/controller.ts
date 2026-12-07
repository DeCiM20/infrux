import { randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import path from "node:path"
import { deleteEphemeralKey, getEphemeralJson, setEphemeralJson } from "@infrux/redis"
import { connections, type RegistryConfig, StorageNotFoundError } from "@infrux/storage"
import { ssh } from "../../services/ssh.js"
import type { Context } from "../../trpc.js"
import type { ConnectRegistryInput, RegistryProvider, RegistryStatusInput, RemoveRegistryInput } from "./schema.js"

function script(filename: string): string {
  return readFileSync(path.join(import.meta.dirname, "scripts", filename), "utf8").replaceAll("\r\n", "\n").trim()
}

const SCRIPTS = { status: script("status.sh"), login: script("login.sh"), logout: script("logout.sh") }

const CACHE_TTL_SECONDS = 600 // 10 minutes

export interface RegistryStatusItem extends RegistryConfig {
  authenticated: boolean
}

export interface RegistryStatusPayload {
  registries: RegistryStatusItem[]
  checkedAt: string
}

interface DockerConfigJson {
  auths?: Record<string, { auth?: string }>
  credHelpers?: Record<string, string>
  credsStore?: string
}

function execScriptCommand(src: string, args: string[] = []): string {
  const quotedArgs = args.map(a => `"${a}"`).join(" ")
  const argClause = quotedArgs ? ` -- ${quotedArgs}` : ""
  return `sh -s${argClause} <<'INFRUX_EOF'\n${src}\nINFRUX_EOF`
}

function normalizeRegistryUrl(provider: RegistryProvider, registryUrl: string): string {
  if (provider === "ghcr") return "ghcr.io"
  if (provider === "dockerhub") return "docker.io"
  return registryUrl.trim().toLowerCase()
}

function getCandidateKeys(registryUrl: string): string[] {
  if (registryUrl === "docker.io") return ["https://index.docker.io/v1/", "docker.io", "index.docker.io"]
  return [registryUrl, `https://${registryUrl}`, `http://${registryUrl}`]
}

function isRegistryAuthenticated(config: DockerConfigJson, registryUrl: string): boolean {
  const keys = getCandidateKeys(registryUrl)
  const auths = config.auths ?? {}
  const credHelpers = config.credHelpers ?? {}

  for (const key of keys) {
    if (typeof auths[key]?.auth === "string" && auths[key].auth.length > 0) return true
    if (typeof credHelpers[key] === "string" && credHelpers[key].length > 0) return true
    if (key in auths && typeof config.credsStore === "string" && config.credsStore.length > 0) return true
  }

  return false
}

export const status = async ({ input }: { ctx: Context; input: RegistryStatusInput }): Promise<RegistryStatusPayload> => {
  const conn = await connections.get(input.cid)
  if (!conn) throw new StorageNotFoundError("Connection", input.cid)

  if (conn.registries.length === 0) return { registries: [], checkedAt: new Date().toISOString() }

  const cacheKey = `${input.cid}:status`
  if (!input.force) {
    const cached = await getEphemeralJson<RegistryStatusPayload>("registry", cacheKey)
    if (cached) return cached
  }

  const res = await ssh.exec(input.cid, execScriptCommand(SCRIPTS.status))
  if (res.exitCode !== 0 && !res.stdout) throw new Error(`Failed to check registry status: ${res.stderr || "unknown error"}`)

  let parsed: DockerConfigJson = {}
  try {
    parsed = JSON.parse(res.stdout.trim() || "{}") as DockerConfigJson
  } catch {
    parsed = {}
  }

  const payload: RegistryStatusPayload = {
    registries: conn.registries.map(reg => ({ ...reg, authenticated: isRegistryAuthenticated(parsed, reg.registryUrl) })),
    checkedAt: new Date().toISOString(),
  }

  await setEphemeralJson("registry", cacheKey, payload, CACHE_TTL_SECONDS)
  return payload
}

export const connect = async ({ input }: { ctx: Context; input: ConnectRegistryInput }) => {
  const conn = await connections.get(input.cid)
  if (!conn) throw new StorageNotFoundError("Connection", input.cid)

  const registryUrl = normalizeRegistryUrl(input.provider, input.registryUrl)
  const res = await ssh.exec(input.cid, execScriptCommand(SCRIPTS.login, [registryUrl, input.username]), { stdin: `${input.token}\n`, passphrase: input.passphrase, timeoutMs: 30_000 })

  const output = [res.stdout, res.stderr].filter(Boolean).join("\n").trim()
  if (res.exitCode !== 0) throw new Error(output || `Failed to authenticate with ${registryUrl}`)

  const now = new Date().toISOString()
  const existing = conn.registries.find(r => r.registryUrl === registryUrl)
  const entry: RegistryConfig = { id: existing?.id ?? randomUUID(), provider: input.provider, registryUrl, username: input.username, updatedAt: now }

  const registries = existing ? conn.registries.map(r => (r.id === existing.id ? entry : r)) : [...conn.registries, entry]

  await connections.update(input.cid, { registries })
  await deleteEphemeralKey("registry", `${input.cid}:status`)
  console.info(`[registry] connect cid=${input.cid} provider=${input.provider} registry=${registryUrl} username=${input.username}`)

  return { ok: true, registry: entry }
}

export const remove = async ({ input }: { ctx: Context; input: RemoveRegistryInput }) => {
  const conn = await connections.get(input.cid)
  if (!conn) throw new StorageNotFoundError("Connection", input.cid)

  const target = conn.registries.find(r => r.id === input.registryId)
  if (!target) throw new StorageNotFoundError("Registry", input.registryId)

  await ssh.exec(input.cid, execScriptCommand(SCRIPTS.logout, [target.registryUrl]), { passphrase: input.passphrase })

  const registries = conn.registries.filter(r => r.id !== input.registryId)
  await connections.update(input.cid, { registries })
  await deleteEphemeralKey("registry", `${input.cid}:status`)
  console.info(`[registry] remove cid=${input.cid} registryId=${input.registryId} registry=${target.registryUrl}`)

  return { removed: true }
}
