import path from "node:path"
import { connections, type DeploymentServiceSummary, deployments, StorageNotFoundError } from "@infrux/storage"
import { env } from "../../env.js"
import { resourceCache } from "../../services/resource-cache.js"
import { ssh } from "../../services/ssh.js"
import type { Context } from "../../trpc.js"
import { assertCronReady, upsertAutoDeployCronJob } from "../cron/controller.js"
import { buildComposeYaml, collectEnvFiles } from "./compose.js"
import type { DeployStackInput, ListDeploymentsInput, ListNetworksInput, RollbackDeploymentInput } from "./schema.js"

const MAX_OUTPUT_CHARS = 16_384

export interface DockerNetworkItem {
  id: string
  name: string
  driver: string
  scope: string
}

async function resolveAppsDir(cid: string): Promise<string> {
  const conn = await connections.get(cid)
  if (!conn) throw new StorageNotFoundError("Connection", cid)
  return conn.appsDir ?? env.APPS_DIR
}

function truncateOutput(text: string): string {
  if (text.length <= MAX_OUTPUT_CHARS) return text
  return `...[truncated]\n${text.slice(-MAX_OUTPUT_CHARS)}`
}

function summarizeServices(input: DeployStackInput): { version: string; services: DeploymentServiceSummary[] } {
  const services: DeploymentServiceSummary[] = input.services.map(svc => {
    const registry = svc.registryUrl.trim().replace(/\/+$/, "")
    const imagePath = svc.imagePath.trim()
    const tag = svc.tag.trim()
    return { identifier: svc.identifier.trim(), image: registry ? `${registry}/${imagePath}:${tag}` : `${imagePath}:${tag}` }
  })

  const firstTag = input.services[0]?.tag.trim() || "latest"
  const version = input.services.length > 1 ? `${firstTag} (+${input.services.length - 1})` : firstTag
  return { version, services }
}

async function invalidateDockerCaches(cid: string): Promise<void> {
  await resourceCache.invalidateResource(cid, "projects", "containers", "images", "networks")
}

async function executeRecordedDeploy(params: { cid: string; projectName: string; projectDir: string; version: string; services: DeploymentServiceSummary[]; trigger: "Manual" | "Rollback"; composeYaml: string; script: string; passphrase?: string }) {
  const previousVersion = await deployments.getLastSuccessfulVersion(params.cid, params.projectName)
  const record = await deployments.create({ cid: params.cid, projectName: params.projectName, version: params.version, previousVersion, services: params.services, status: "In progress", trigger: params.trigger, composeYaml: params.composeYaml })

  const startedAt = Date.now()
  console.info(`[deployments] start cid=${params.cid} deploymentId=${record.id} project=${params.projectName} trigger=${params.trigger} version=${params.version} services=${params.services.length}`)
  try {
    const res = await ssh.exec(params.cid, `sh -s <<'INFRUX_EOF'\n${params.script}\nINFRUX_EOF`, { passphrase: params.passphrase, timeoutMs: 300_000 })
    const output = truncateOutput([res.stdout, res.stderr].filter(Boolean).join("\n").trim())
    if (res.exitCode !== 0) throw new Error(output || `Failed to deploy "${params.projectName}"`)

    const durationMs = Date.now() - startedAt
    await deployments.update(params.cid, record.id, { status: "Success", finishedAt: new Date().toISOString(), durationMs, output })

    await invalidateDockerCaches(params.cid)
    console.info(`[deployments] success cid=${params.cid} deploymentId=${record.id} project=${params.projectName} durationMs=${durationMs}`)
    return { ok: true, deploymentId: record.id, projectDir: params.projectDir, output }
  } catch (err) {
    const durationMs = Date.now() - startedAt
    const message = err instanceof Error ? err.message : `Failed to deploy "${params.projectName}"`
    await deployments.update(params.cid, record.id, { status: "Failed", finishedAt: new Date().toISOString(), durationMs, output: truncateOutput(message) })
    console.error(`[deployments] failed cid=${params.cid} deploymentId=${record.id} project=${params.projectName} durationMs=${durationMs}`)
    throw err
  }
}

export const list = async ({ input }: { ctx: Context; input: ListDeploymentsInput }) => {
  const conn = await connections.get(input.cid)
  if (!conn) throw new StorageNotFoundError("Connection", input.cid)
  return deployments.list(input.cid)
}

export const networks = async ({ input }: { ctx: Context; input: ListNetworksInput }): Promise<DockerNetworkItem[]> => {
  return resourceCache.fetchResource({
    cid: input.cid,
    resource: "networks",
    force: input.force,
    command: "docker network ls --format '{{json .}}'",
    parse: res => {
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

      return items
    },
  })
}

export const deploy = async ({ input }: { ctx: Context; input: DeployStackInput }) => {
  if (input.autoDeploy?.enabled) {
    await assertCronReady(input.cid, input.passphrase)
  }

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

  const { version, services } = summarizeServices(input)
  const result = await executeRecordedDeploy({ cid: input.cid, projectName: input.projectName, projectDir, version, services, trigger: "Manual", composeYaml, script: lines.join("\n"), passphrase: input.passphrase })

  if (input.autoDeploy?.enabled) await upsertAutoDeployCronJob({ cid: input.cid, projectName: input.projectName, schedule: input.autoDeploy.schedule, autoRollback: input.autoDeploy.autoRollback, passphrase: input.passphrase })

  return result
}

export const rollback = async ({ input }: { ctx: Context; input: RollbackDeploymentInput }) => {
  const target = await deployments.get(input.cid, input.deploymentId)
  if (!target) throw new StorageNotFoundError("Deployment", input.deploymentId)
  if (!target.composeYaml) throw new Error("No compose snapshot is available for this deployment")

  const appsDir = await resolveAppsDir(input.cid)
  const projectDir = `${appsDir.replace(/\/+$/, "")}/${target.projectName}`
  const composeB64 = Buffer.from(target.composeYaml, "utf8").toString("base64")

  const script = ["set -eu", `mkdir -p "${projectDir}"`, `printf "%s" "${composeB64}" | base64 -d > "${projectDir}/compose.yaml"`, `cd "${projectDir}"`, "docker compose pull --ignore-buildable", "docker compose up -d"].join("\n")

  return executeRecordedDeploy({ cid: input.cid, projectName: target.projectName, projectDir, version: target.version, services: target.services, trigger: "Rollback", composeYaml: target.composeYaml, script, passphrase: input.passphrase })
}
