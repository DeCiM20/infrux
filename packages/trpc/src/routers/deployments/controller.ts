import path from "node:path"
import { deleteEphemeralKey, getEphemeralJson, setEphemeralJson } from "@servix/redis"
import { connections } from "@servix/storage"
import { env } from "../../env.js"
import { ssh } from "../../services/ssh.js"
import type { Context } from "../../trpc.js"
import { buildComposeYaml, collectEnvFiles } from "./compose.js"
import type { DeployStackInput, ListNetworksInput } from "./schema.js"

const NETWORKS_CACHE_TTL_SECONDS = 120

export interface DockerNetworkItem {
  id: string
  name: string
  driver: string
  scope: string
}

async function resolveAppsDir(cid: string): Promise<string> {
  const conn = await connections.get(cid)
  return conn?.appsDir ?? env.APPS_DIR
}

export const networks = async ({ input }: { ctx: Context; input: ListNetworksInput }): Promise<DockerNetworkItem[]> => {
  const cacheKey = `${input.cid}:networks`
  if (!input.force) {
    const cached = await getEphemeralJson<DockerNetworkItem[]>("docker", cacheKey)
    if (cached) return cached
  }

  const res = await ssh.exec(input.cid, "docker network ls --format '{{json .}}'")
  if (res.exitCode !== 0 && !res.stdout) throw new Error(res.stderr || "Failed to list Docker networks")

  const items: DockerNetworkItem[] = []
  for (const line of res.stdout.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const parsed = JSON.parse(trimmed) as { ID?: string; Name?: string; Driver?: string; Scope?: string }
    const name = parsed.Name ?? ""
    if (!name || name === "host" || name === "none") continue
    items.push({ id: parsed.ID ?? name, name, driver: parsed.Driver ?? "bridge", scope: parsed.Scope ?? "local" })
  }

  await setEphemeralJson("docker", cacheKey, items, NETWORKS_CACHE_TTL_SECONDS)
  return items
}

export const deploy = async ({ input }: { ctx: Context; input: DeployStackInput }) => {
  const appsDir = await resolveAppsDir(input.cid)
  const projectDir = `${appsDir.replace(/\/+$/, "")}/${input.projectName}`

  const composeYaml = buildComposeYaml(input.networks, input.services)
  const envFiles = collectEnvFiles(input.services)

  const lines: string[] = ["set -eu", `mkdir -p "${projectDir}"`]

  for (const net of input.networks) {
    if (net.external) {
      const name = net.name.trim()
      lines.push(`docker network inspect "${name}" >/dev/null 2>&1 || docker network create "${name}"`)
    }
  }

  const composeB64 = Buffer.from(composeYaml, "utf8").toString("base64")
  lines.push(`printf "%s" "${composeB64}" | base64 -d > "${projectDir}/compose.yaml"`)

  for (const [relPath, content] of envFiles) {
    const targetPath = `${projectDir}/${relPath}`
    const targetDir = path.posix.dirname(targetPath)
    if (targetDir !== projectDir) lines.push(`mkdir -p "${targetDir}"`)
    const envB64 = Buffer.from(content, "utf8").toString("base64")
    lines.push(`printf "%s" "${envB64}" | base64 -d > "${targetPath}"`)
    lines.push(`chmod 600 "${targetPath}"`)
  }

  const hasBuild = input.services.some(s => s.source === "build")
  lines.push(`cd "${projectDir}"`)
  lines.push("docker compose pull --ignore-buildable")
  lines.push(hasBuild ? "docker compose up -d --build" : "docker compose up -d")

  const script = lines.join("\n")
  const res = await ssh.exec(input.cid, `sh -s <<'SERVIX_EOF'\n${script}\nSERVIX_EOF`, { passphrase: input.passphrase, timeoutMs: 300_000 })

  const output = [res.stdout, res.stderr].filter(Boolean).join("\n").trim()
  if (res.exitCode !== 0) throw new Error(output || `Failed to deploy "${input.projectName}"`)

  await Promise.all([deleteEphemeralKey("docker", `${input.cid}:projects`), deleteEphemeralKey("docker", `${input.cid}:containers`), deleteEphemeralKey("docker", `${input.cid}:images`), deleteEphemeralKey("docker", `${input.cid}:networks`)])

  return { ok: true, projectDir, output }
}
