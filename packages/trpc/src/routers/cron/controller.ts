import crypto from "node:crypto"
import { readFileSync } from "node:fs"
import path from "node:path"
import { connections } from "@infrux/storage"
import { resourceCache } from "../../services/resource-cache.js"
import { ssh } from "../../services/ssh.js"
import { getVpsTaskStatus, startVpsTask, type VpsTaskStatus } from "../../services/vps-task.js"
import type { Context } from "../../trpc.js"
import type { CreateCronJobInput, CronJobConfig, CronJobIdInput, CronJobLogsInput, CronJobType, InstallCronInput, ListCronJobsInput, ToggleCronJobInput, UpdateCronJobInput } from "./schema.js"

const INSTALL_SCRIPT = readFileSync(path.join(import.meta.dirname, "scripts", "install.sh"), "utf8").replaceAll("\r\n", "\n").trim()
const AUTO_DEPLOY_SCRIPT = readFileSync(path.join(import.meta.dirname, "scripts", "auto-deploy.sh"), "utf8").replaceAll("\r\n", "\n").trim()

const META_PREFIX = "# infrux-job:"
// Prefix used to pause a managed job in crontab without deleting it
const DISABLED_PREFIX = "# DISABLED: "

export interface ManagedCronJob {
  id: string
  name: string
  schedule: string
  type: CronJobType
  config: CronJobConfig
  enabled: boolean
  saveLogs: boolean
  preventOverlap: boolean
  commandPreview: string
}

export interface UnmanagedCronJob {
  lineNumber: number
  schedule: string
  command: string
  raw: string
}

export interface CronListResponse {
  installed: boolean
  serviceActive: boolean
  installTask: VpsTaskStatus
  jobs: ManagedCronJob[]
  unmanaged: UnmanagedCronJob[]
}

interface StoredMeta {
  id: string
  name: string
  type: CronJobType
  config: CronJobConfig
  saveLogs: boolean
  preventOverlap: boolean
}

// Wrap a value in single quotes safely for POSIX sh execution
function shellEscape(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`
}

// Turn structured job settings into the actual shell command to run on the VPS
function buildCoreCommand(type: CronJobType, config: CronJobConfig, appsDir: string): string {
  if (type === "docker-cleanup") {
    const parts: string[] = []
    if (config.pruneStoppedContainers) parts.push("docker container prune -f")
    // Removing all unused images (-af) already includes dangling images
    if (config.pruneUnusedImages) parts.push("docker image prune -af")
    else if (config.pruneDanglingImages) parts.push("docker image prune -f")
    if (config.pruneBuildCache) parts.push("docker builder prune -f")
    if (parts.length === 0) throw new Error("Select at least one Docker cleanup option")
    return parts.join(" && ")
  }

  if (type === "container-exec") {
    if (!config.containerName) throw new Error("Container name is required")
    if (!config.command) throw new Error("Command is required")
    return `docker exec ${config.containerName} sh -lc ${shellEscape(config.command)}`
  }

  if (type === "auto-deploy") {
    if (!config.projectName) throw new Error("Project name is required")
    const autoRollback = config.autoRollback !== false ? "1" : "0"
    return `sh "$HOME/.infrux/scripts/auto-deploy.sh" --project ${shellEscape(config.projectName)} --apps-dir ${shellEscape(appsDir)} --auto-rollback ${autoRollback}`
  }

  if (type === "project-action") {
    if (!config.projectName) throw new Error("Project name is required")
    const projectDir = `${appsDir.replace(/\/+$/, "")}/${config.projectName}`
    const actionCmd = config.projectAction === "pull-recreate" ? "docker compose pull && docker compose up -d" : "docker compose restart"
    return `cd ${shellEscape(projectDir)} && ${actionCmd}`
  }

  if (type === "http") {
    if (!config.httpUrl) throw new Error("URL is required")
    const method = config.httpMethod ?? "GET"
    const headerArg = config.httpHeader ? ` -H ${shellEscape(config.httpHeader)}` : ""
    return `curl -fsSL -X ${method}${headerArg} ${shellEscape(config.httpUrl)}`
  }

  if (!config.command) throw new Error("Command is required")
  if (config.workdir) return `cd ${shellEscape(config.workdir)} && ${config.command}`
  return config.command
}

// Wrap the core command with optional flock locking and timestamped log capture
function buildCronCommand(id: string, coreCommand: string, saveLogs: boolean, preventOverlap: boolean): string {
  let cmd = coreCommand
  // Non-blocking lock prevents a slow run from overlapping the next schedule tick
  if (preventOverlap) cmd = `flock -n /tmp/infrux-cron-${id}.lock sh -c ${shellEscape(cmd)}`
  if (saveLogs) {
    const logFile = `"$HOME/.infrux/cron/${id}.log"`
    cmd = `mkdir -p "$HOME/.infrux/cron" && { echo "=== $(date -u '+%Y-%m-%d %H:%M:%S UTC') ==="; ${cmd}; } >> ${logFile} 2>&1`
  }
  return cmd
}

// Encode job metadata as base64 so crontab never interprets special characters
function encodeMeta(meta: StoredMeta): string {
  return `${META_PREFIX}${Buffer.from(JSON.stringify(meta), "utf8").toString("base64")}`
}

// Parse a base64 metadata comment line back into structured job metadata
function decodeMeta(line: string): StoredMeta | null {
  if (!line.startsWith(META_PREFIX)) return null
  try {
    const raw = line.slice(META_PREFIX.length).trim()
    return JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as StoredMeta
  } catch {
    return null
  }
}

// Split raw crontab text into Infrux-managed jobs, unmanaged entries, and preserved lines
function parseCrontab(rawCrontab: string, appsDir: string): { managed: ManagedCronJob[]; unmanaged: UnmanagedCronJob[]; otherLines: string[] } {
  const lines = rawCrontab.split(/\r?\n/)
  const managed: ManagedCronJob[] = []
  const unmanaged: UnmanagedCronJob[] = []
  const otherLines: string[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? ""
    const trimmed = line.trim()

    // Check if this line is an Infrux metadata marker followed by a cron entry
    const meta = decodeMeta(trimmed)
    if (meta && i + 1 < lines.length) {
      const nextLine = (lines[i + 1] ?? "").trim()
      const isDisabled = nextLine.startsWith(DISABLED_PREFIX)
      const activeLine = isDisabled ? nextLine.slice(DISABLED_PREFIX.length).trim() : nextLine
      const match = /^(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/.exec(activeLine)

      if (match) {
        let preview = ""
        try {
          preview = buildCoreCommand(meta.type, meta.config, appsDir)
        } catch {
          preview = match[2] ?? ""
        }
        managed.push({ id: meta.id, name: meta.name, schedule: match[1]!, type: meta.type, config: meta.config, enabled: !isDisabled, saveLogs: meta.saveLogs, preventOverlap: meta.preventOverlap, commandPreview: preview })
        // Skip the paired cron line on the next iteration
        i++
        continue
      }
    }

    // Preserve all non-Infrux lines (comments, env vars, unmanaged jobs) untouched
    otherLines.push(line)

    if (!trimmed || trimmed.startsWith("#")) continue
    const match = /^(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/.exec(trimmed)
    if (match) unmanaged.push({ lineNumber: i + 1, schedule: match[1]!, command: match[2]!, raw: trimmed })
  }

  return { managed, unmanaged, otherLines }
}

// Read the current user's crontab over SSH (returns empty string if none exists)
async function readRawCrontab(cid: string): Promise<string> {
  const res = await ssh.exec(cid, "crontab -l 2>/dev/null || true")
  return res.stdout
}

// Rebuild and install the updated crontab while preserving non-Infrux lines
async function writeCrontab(cid: string, otherLines: string[], managed: ManagedCronJob[], appsDir: string): Promise<void> {
  // Trim trailing blank lines so repeated edits don't accumulate whitespace
  const cleanedOther = [...otherLines]
  while (cleanedOther.length > 0 && cleanedOther[cleanedOther.length - 1] === "") {
    cleanedOther.pop()
  }

  const managedBlocks: string[] = []
  for (const job of managed) {
    const core = buildCoreCommand(job.type, job.config, appsDir)
    const fullCmd = buildCronCommand(job.id, core, job.saveLogs, job.preventOverlap)
    const metaLine = encodeMeta({ id: job.id, name: job.name, type: job.type, config: job.config, saveLogs: job.saveLogs, preventOverlap: job.preventOverlap })
    const cronLine = `${job.schedule} ${fullCmd}`
    managedBlocks.push(metaLine, job.enabled ? cronLine : `${DISABLED_PREFIX}${cronLine}`)
  }

  const finalLines = [...cleanedOther, ...(cleanedOther.length > 0 && managedBlocks.length > 0 ? [""] : []), ...managedBlocks]
  const content = finalLines.length > 0 ? `${finalLines.join("\n")}\n` : ""

  // Remove the crontab completely if no entries remain
  if (!content) {
    await ssh.exec(cid, "crontab -r 2>/dev/null || true")
    return
  }

  // Stream base64-encoded crontab to avoid quoting/escaping issues over SSH
  const b64 = Buffer.from(content, "utf8").toString("base64")
  const res = await ssh.exec(cid, `printf '%s' '${b64}' | base64 -d | crontab -`)
  if (res.exitCode !== 0) throw new Error(res.stderr || "Failed to update crontab on server")
}

// Resolve the server's configured Compose apps directory
async function getAppsDir(cid: string): Promise<string> {
  const conn = await connections.get(cid)
  return conn?.appsDir ?? "/srv/apps"
}

// Check whether crontab is installed and the cron daemon is running on the VPS
export async function checkCronStatus(cid: string): Promise<{ installed: boolean; serviceActive: boolean }> {
  const res = await ssh.exec(cid, "command -v crontab >/dev/null 2>&1 && echo INSTALLED || echo MISSING; (systemctl is-active --quiet cron 2>/dev/null || systemctl is-active --quiet crond 2>/dev/null || pgrep -x cron >/dev/null 2>&1 || pgrep -x crond >/dev/null 2>&1) && echo ACTIVE || echo INACTIVE")
  const lines = res.stdout.split(/\r?\n/).map(l => l.trim())
  return {
    installed: lines.includes("INSTALLED"),
    serviceActive: lines.includes("ACTIVE"),
  }
}

// Verify cron is installed and running before allowing auto-deploy cron jobs
export async function assertCronReady(cid: string, passphrase?: string): Promise<void> {
  const cronStatus = await checkCronStatus(cid)
  if (!cronStatus.installed || !cronStatus.serviceActive) throw new Error(!cronStatus.installed ? "Cron is not installed on this server. Please install and set up cron on the Cron Jobs page first." : "The cron service is not active on this server. Please start/enable cron on the Cron Jobs page first.")
  void passphrase
}

// Upload/update the shared auto-deploy helper script on the VPS
export async function ensureAutoDeployScript(cid: string, passphrase?: string): Promise<void> {
  const b64 = Buffer.from(`${AUTO_DEPLOY_SCRIPT}\n`, "utf8").toString("base64")
  const res = await ssh.exec(cid, `mkdir -p "$HOME/.infrux/scripts" && printf '%s' '${b64}' | base64 -d > "$HOME/.infrux/scripts/auto-deploy.sh" && chmod +x "$HOME/.infrux/scripts/auto-deploy.sh"`, { passphrase })
  if (res.exitCode !== 0) throw new Error(res.stderr || "Failed to install auto-deploy helper script on server")
}

// Lightweight query returning whether cron is installed and active on the VPS
export const status = async ({ input }: { ctx: Context; input: InstallCronInput }): Promise<{ installed: boolean; serviceActive: boolean; installTask: VpsTaskStatus }> => {
  const [cronStatus, installTask] = await Promise.all([checkCronStatus(input.cid), getVpsTaskStatus(input.cid, "cron-install")])
  return { ...cronStatus, installTask }
}

// List Infrux-managed and unmanaged cron jobs (with short Redis cache)
export const list = async ({ input }: { ctx: Context; input: ListCronJobsInput }): Promise<CronListResponse> => {
  return resourceCache.fetchResource({
    cid: input.cid,
    resource: "cron",
    force: input.force,
    shouldCache: result => result.installTask.status !== "running",
    fetch: async () => {
      const [cronStatus, installTask] = await Promise.all([checkCronStatus(input.cid), getVpsTaskStatus(input.cid, "cron-install")])
      if (!cronStatus.installed) return { installed: false, serviceActive: false, installTask, jobs: [], unmanaged: [] }

      const [raw, appsDir] = await Promise.all([readRawCrontab(input.cid), getAppsDir(input.cid)])
      const { managed, unmanaged } = parseCrontab(raw, appsDir)
      return { installed: true, serviceActive: cronStatus.serviceActive, installTask, jobs: managed, unmanaged }
    },
  })
}

// Launch detached cron installation on the VPS so SSH/HTTP never times out
export const install = async ({ input }: { ctx: Context; input: InstallCronInput }): Promise<{ started: boolean; alreadyRunning: boolean }> => {
  const res = await startVpsTask(input.cid, "cron-install", INSTALL_SCRIPT)
  await resourceCache.invalidateResource(input.cid, "cron")
  console.info(`[cron] install cid=${input.cid} started=${res.started} alreadyRunning=${res.alreadyRunning}`)
  return res
}

// Create a new managed cron job and append it to the server's crontab
export const create = async ({ input }: { ctx: Context; input: CreateCronJobInput }): Promise<ManagedCronJob> => {
  if (input.type === "auto-deploy") {
    await assertCronReady(input.cid)
    await ensureAutoDeployScript(input.cid)
  }

  const [raw, appsDir] = await Promise.all([readRawCrontab(input.cid), getAppsDir(input.cid)])
  const { managed, otherLines } = parseCrontab(raw, appsDir)

  const id = crypto.randomBytes(6).toString("hex")
  const core = buildCoreCommand(input.type, input.config, appsDir)
  const job: ManagedCronJob = { id, name: input.name, schedule: input.schedule, type: input.type, config: input.config, enabled: input.enabled, saveLogs: input.saveLogs, preventOverlap: input.preventOverlap, commandPreview: core }

  await writeCrontab(input.cid, otherLines, [...managed, job], appsDir)
  await resourceCache.invalidateResource(input.cid, "cron")
  console.info(`[cron] create cid=${input.cid} id=${job.id} name="${job.name}" type=${job.type} schedule="${job.schedule}" enabled=${job.enabled}`)
  return job
}

// Create or update the auto-deploy cron job for a specific Compose project
export async function upsertAutoDeployCronJob(params: { cid: string; projectName: string; schedule: string; autoRollback: boolean; passphrase?: string }): Promise<ManagedCronJob> {
  await assertCronReady(params.cid, params.passphrase)
  await ensureAutoDeployScript(params.cid, params.passphrase)

  const [raw, appsDir] = await Promise.all([readRawCrontab(params.cid), getAppsDir(params.cid)])
  const { managed, otherLines } = parseCrontab(raw, appsDir)

  const config: CronJobConfig = { projectName: params.projectName, autoRollback: params.autoRollback }
  const core = buildCoreCommand("auto-deploy", config, appsDir)
  const existingIdx = managed.findIndex(j => j.type === "auto-deploy" && j.config.projectName === params.projectName)

  if (existingIdx >= 0) {
    const existing = managed[existingIdx]!
    const updated: ManagedCronJob = { ...existing, name: `Auto-deploy ${params.projectName}`, schedule: params.schedule, config, enabled: true, saveLogs: true, preventOverlap: true, commandPreview: core }
    managed[existingIdx] = updated
    await writeCrontab(params.cid, otherLines, managed, appsDir)
    await resourceCache.invalidateResource(params.cid, "cron")
    console.info(`[cron] upsert auto-deploy updated cid=${params.cid} id=${updated.id} project=${params.projectName}`)
    return updated
  }

  const id = crypto.randomBytes(6).toString("hex")
  const job: ManagedCronJob = { id, name: `Auto-deploy ${params.projectName}`, schedule: params.schedule, type: "auto-deploy", config, enabled: true, saveLogs: true, preventOverlap: true, commandPreview: core }
  await writeCrontab(params.cid, otherLines, [...managed, job], appsDir)
  await resourceCache.invalidateResource(params.cid, "cron")
  console.info(`[cron] upsert auto-deploy created cid=${params.cid} id=${job.id} project=${params.projectName}`)
  return job
}

// Update an existing managed cron job in place
export const update = async ({ input }: { ctx: Context; input: UpdateCronJobInput }): Promise<ManagedCronJob> => {
  if (input.type === "auto-deploy") {
    await assertCronReady(input.cid)
    await ensureAutoDeployScript(input.cid)
  }

  const [raw, appsDir] = await Promise.all([readRawCrontab(input.cid), getAppsDir(input.cid)])
  const { managed, otherLines } = parseCrontab(raw, appsDir)

  const index = managed.findIndex(j => j.id === input.id)
  if (index === -1) throw new Error("Cron job not found")

  const core = buildCoreCommand(input.type, input.config, appsDir)
  const updated: ManagedCronJob = { id: input.id, name: input.name, schedule: input.schedule, type: input.type, config: input.config, enabled: input.enabled, saveLogs: input.saveLogs, preventOverlap: input.preventOverlap, commandPreview: core }

  managed[index] = updated
  await writeCrontab(input.cid, otherLines, managed, appsDir)
  await resourceCache.invalidateResource(input.cid, "cron")
  console.info(`[cron] update cid=${input.cid} id=${input.id} name="${input.name}" type=${input.type} schedule="${input.schedule}" enabled=${input.enabled}`)
  return updated
}

// Pause or resume a managed cron job by toggling its DISABLED prefix in crontab
export const toggle = async ({ input }: { ctx: Context; input: ToggleCronJobInput }): Promise<ManagedCronJob> => {
  const [raw, appsDir] = await Promise.all([readRawCrontab(input.cid), getAppsDir(input.cid)])
  const { managed, otherLines } = parseCrontab(raw, appsDir)

  const job = managed.find(j => j.id === input.id)
  if (!job) throw new Error("Cron job not found")

  job.enabled = input.enabled
  await writeCrontab(input.cid, otherLines, managed, appsDir)
  await resourceCache.invalidateResource(input.cid, "cron")
  console.info(`[cron] toggle cid=${input.cid} id=${input.id} enabled=${input.enabled}`)
  return job
}

// Remove a managed cron job from crontab and delete its saved log file
export const remove = async ({ input }: { ctx: Context; input: CronJobIdInput }): Promise<{ ok: true }> => {
  const [raw, appsDir] = await Promise.all([readRawCrontab(input.cid), getAppsDir(input.cid)])
  const { managed, otherLines } = parseCrontab(raw, appsDir)

  const filtered = managed.filter(j => j.id !== input.id)
  await writeCrontab(input.cid, otherLines, filtered, appsDir)
  await ssh.exec(input.cid, `rm -f "$HOME/.infrux/cron/${input.id}.log"`).catch(() => {})
  await resourceCache.invalidateResource(input.cid, "cron")
  console.info(`[cron] delete cid=${input.cid} id=${input.id}`)
  return { ok: true }
}

// Execute a managed cron job immediately over SSH and record manual output if saveLogs is enabled
export const run = async ({ input }: { ctx: Context; input: CronJobIdInput }): Promise<{ exitCode: number; output: string; durationMs: number }> => {
  const [raw, appsDir] = await Promise.all([readRawCrontab(input.cid), getAppsDir(input.cid)])
  const { managed } = parseCrontab(raw, appsDir)
  const job = managed.find(j => j.id === input.id)
  if (!job) throw new Error("Cron job not found")

  if (job.type === "auto-deploy") await ensureAutoDeployScript(input.cid)
  const core = buildCoreCommand(job.type, job.config, appsDir)
  const startedAt = Date.now()
  const res = await ssh.exec(input.cid, core)
  const durationMs = Date.now() - startedAt
  const combined = [res.stdout, res.stderr].filter(Boolean).join("\n").trim()

  if (job.saveLogs) {
    const header = `=== [manual] $(date -u '+%Y-%m-%d %H:%M:%S UTC') (exit ${res.exitCode}) ===`
    const payloadB64 = Buffer.from(combined ? `${combined}\n` : "(no output)\n", "utf8").toString("base64")
    await ssh.exec(input.cid, `mkdir -p "$HOME/.infrux/cron" && { echo "${header}"; printf '%s' '${payloadB64}' | base64 -d; } >> "$HOME/.infrux/cron/${job.id}.log"`).catch(() => {})
  }

  const exitCode = res.exitCode ?? -1
  console.info(`[cron] run cid=${input.cid} id=${job.id} name="${job.name}" type=${job.type} exitCode=${exitCode} durationMs=${durationMs}`)
  return { exitCode, output: combined || "(no output)", durationMs }
}

// Fetch the last N lines of a job's log file from ~/.infrux/cron/<id>.log
export const logs = async ({ input }: { ctx: Context; input: CronJobLogsInput }): Promise<{ content: string }> => {
  const res = await ssh.exec(input.cid, `if [ -f "$HOME/.infrux/cron/${input.id}.log" ]; then tail -n ${input.tail} "$HOME/.infrux/cron/${input.id}.log"; else echo ""; fi`)
  return { content: res.stdout.trim() }
}
