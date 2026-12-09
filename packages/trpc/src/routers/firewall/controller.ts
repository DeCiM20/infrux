import { readFileSync } from "node:fs"
import path from "node:path"
import { deleteEphemeralKey, getEphemeralJson, setEphemeralJson } from "@infrux/redis"
import { connections } from "@infrux/storage"
import { ssh } from "../../services/ssh.js"
import { getVpsTaskStatus, startVpsTask, type VpsTaskStatus } from "../../services/vps-task.js"
import type { Context } from "../../trpc.js"
import type { AddRuleInput, DeleteRuleInput, FirewallPolicy, FirewallStatusInput, InstallFirewallInput, ResetFirewallInput, SetDefaultPolicyInput, ToggleFirewallInput } from "./schema.js"

const INSTALL_SCRIPT = readFileSync(path.join(import.meta.dirname, "scripts", "install.sh"), "utf8").replaceAll("\r\n", "\n").trim()
const STATUS_SCRIPT = readFileSync(path.join(import.meta.dirname, "scripts", "status.sh"), "utf8").replaceAll("\r\n", "\n").trim()

const FIREWALL_CACHE_TTL_SECONDS = 15

export interface FirewallRule {
  number: number
  to: string
  action: "ALLOW" | "DENY" | "REJECT" | "LIMIT"
  direction: "IN" | "OUT" | "FWD"
  from: string
  v6: boolean
  comment: string
}

export interface FirewallStatusResponse {
  installed: boolean
  active: boolean
  sshPort: number
  defaultIncoming: FirewallPolicy | null
  defaultOutgoing: FirewallPolicy | null
  logging: string | null
  rules: FirewallRule[]
  installTask: VpsTaskStatus
}

function shellEscape(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`
}

function execScriptCommand(script: string, args: (string | number)[] = []): string {
  const quotedArgs = args.map(arg => shellEscape(String(arg))).join(" ")
  return `sh -s -- ${quotedArgs} <<'__INFRUX_SCRIPT__'\n${script}\n__INFRUX_SCRIPT__`
}

function sudoPrefix(): string {
  return 'export PATH="$PATH:/usr/local/sbin:/usr/local/bin:/usr/sbin:/sbin"; SUDO=""; if [ "$(id -u)" -ne 0 ]; then SUDO="sudo -n"; fi'
}

function cacheKey(cid: string): string {
  return `${cid}:firewall`
}

async function invalidateCache(cid: string): Promise<void> {
  await deleteEphemeralKey("docker", cacheKey(cid))
}

interface ParseVerboseOutputProps {
  active: boolean
  defaultIncoming: FirewallPolicy | null
  defaultOutgoing: FirewallPolicy | null
  logging: string | null
}

function parseVerboseOutput(output: string): ParseVerboseOutputProps {
  const active = /^Status:\s*active\b/im.test(output)
  let defaultIncoming: FirewallPolicy | null = null
  let defaultOutgoing: FirewallPolicy | null = null
  let logging: string | null = null

  const defaultMatch = /^Default:\s*(.+)$/im.exec(output)
  if (defaultMatch?.[1]) {
    const line = defaultMatch[1]
    const inMatch = /(allow|deny|reject)\s*\(incoming\)/i.exec(line)
    const outMatch = /(allow|deny|reject)\s*\(outgoing\)/i.exec(line)
    if (inMatch?.[1]) defaultIncoming = inMatch[1].toLowerCase() as FirewallPolicy
    if (outMatch?.[1]) defaultOutgoing = outMatch[1].toLowerCase() as FirewallPolicy
  }

  const loggingMatch = /^Logging:\s*(.+)$/im.exec(output)
  if (loggingMatch?.[1]) logging = loggingMatch[1].trim()

  return { active, defaultIncoming, defaultOutgoing, logging }
}

function parseNumberedRules(output: string): FirewallRule[] {
  const rules: FirewallRule[] = []
  const lines = output.split(/\r?\n/)

  for (const line of lines) {
    const match = /^\[\s*(\d+)\]\s+(.+?)\s{2,}(ALLOW|DENY|REJECT|LIMIT)(?:\s+(IN|OUT|FWD))?\s+(.+)$/i.exec(line.trim())
    if (!match) continue

    const number = Number(match[1])
    const rawTo = (match[2] ?? "").trim()
    const action = (match[3] ?? "ALLOW").toUpperCase() as FirewallRule["action"]
    const direction = (match[4] ?? "IN").toUpperCase() as FirewallRule["direction"]
    const rest = (match[5] ?? "").trim()

    let from = rest
    let comment = ""
    const commentMatch = /^(.*?)\s+#\s*(.+)$/.exec(rest)
    if (commentMatch) {
      from = (commentMatch[1] ?? "").trim()
      comment = (commentMatch[2] ?? "").trim()
    }

    const v6 = /\(v6\)/i.test(rawTo) || /\(v6\)/i.test(from)

    rules.push({ number, to: rawTo, action, direction, from: from || "Anywhere", v6, comment })
  }

  return rules
}

function parseStatusOutput(stdout: string, sshPort: number, installTask: VpsTaskStatus): FirewallStatusResponse {
  const installed = /^INSTALLED=1/m.test(stdout)
  if (!installed) return { installed: false, active: false, sshPort, defaultIncoming: null, defaultOutgoing: null, logging: null, rules: [], installTask }

  const verboseMarker = "---UFW_VERBOSE---"
  const numberedMarker = "---UFW_NUMBERED---"
  const verboseStart = stdout.indexOf(verboseMarker)
  const numberedStart = stdout.indexOf(numberedMarker)

  const verboseText = verboseStart !== -1 ? stdout.slice(verboseStart + verboseMarker.length, numberedStart !== -1 ? numberedStart : undefined) : ""
  const numberedText = numberedStart !== -1 ? stdout.slice(numberedStart + numberedMarker.length) : ""

  const parsedVerbose = parseVerboseOutput(verboseText)
  const rules = parsedVerbose.active ? parseNumberedRules(numberedText) : []

  return { installed: true, active: parsedVerbose.active, sshPort, defaultIncoming: parsedVerbose.defaultIncoming, defaultOutgoing: parsedVerbose.defaultOutgoing, logging: parsedVerbose.logging, rules, installTask }
}

export const status = async ({ input }: { ctx: Context; input: FirewallStatusInput }): Promise<FirewallStatusResponse> => {
  const [conn, installTask] = await Promise.all([connections.get(input.cid), getVpsTaskStatus(input.cid, "firewall-install")])
  const sshPort = conn?.port || 22

  if (!input.force && installTask.status !== "running") {
    const cached = await getEphemeralJson<Omit<FirewallStatusResponse, "installTask">>("docker", cacheKey(input.cid))
    if (cached) return { ...cached, installTask }
  }

  const result = await ssh.exec(input.cid, execScriptCommand(STATUS_SCRIPT), { timeoutMs: 15_000 })
  if (result.exitCode !== 0 && !result.stdout) throw new Error(`Failed to inspect firewall status: ${result.stderr || "unknown error"}`)

  const parsed = parseStatusOutput(result.stdout, sshPort, installTask)
  if (installTask.status !== "running") {
    const { installTask: _task, ...cacheable } = parsed
    await setEphemeralJson("docker", cacheKey(input.cid), cacheable, FIREWALL_CACHE_TTL_SECONDS)
  }

  return parsed
}

export const install = async ({ input }: { ctx: Context; input: InstallFirewallInput }) => {
  const conn = await connections.get(input.cid)
  const sshPort = conn?.port || 22
  await invalidateCache(input.cid)
  const result = await startVpsTask(input.cid, "firewall-install", INSTALL_SCRIPT, [sshPort])
  return { ok: true, started: result.started, alreadyRunning: result.alreadyRunning }
}

export const toggle = async ({ input }: { ctx: Context; input: ToggleFirewallInput }) => {
  const conn = await connections.get(input.cid)
  const sshPort = conn?.port || 22

  // Always ensure the active SSH port is allowed before enabling UFW to prevent lockout
  const cmd = input.enabled ? `${sudoPrefix()}; $SUDO ufw allow ${sshPort}/tcp comment 'SSH' >/dev/null 2>&1 || true; $SUDO ufw --force enable` : `${sudoPrefix()}; $SUDO ufw disable`

  const result = await ssh.exec(input.cid, cmd, { timeoutMs: 15_000 })
  if (result.exitCode !== 0) throw new Error(result.stderr.trim() || result.stdout.trim() || `Failed to ${input.enabled ? "enable" : "disable"} firewall`)

  await invalidateCache(input.cid)
  return { ok: true, enabled: input.enabled }
}

export const setPolicy = async ({ input }: { ctx: Context; input: SetDefaultPolicyInput }) => {
  const cmd = `${sudoPrefix()}; $SUDO ufw default ${input.policy} ${input.direction}`
  const result = await ssh.exec(input.cid, cmd, { timeoutMs: 15_000 })
  if (result.exitCode !== 0) throw new Error(result.stderr.trim() || result.stdout.trim() || "Failed to update default firewall policy")

  await invalidateCache(input.cid)
  return { ok: true }
}

function portMatches(portSpec: string, targetPort: number): boolean {
  if (portSpec === "any") return true
  const [startStr, endStr] = portSpec.split(":")
  const start = Number(startStr)
  if (!endStr) return start === targetPort
  const end = Number(endStr)
  return targetPort >= start && targetPort <= end
}

function isBlockingSshInput(input: AddRuleInput, sshPort: number): boolean {
  if (input.direction !== "in") return false
  if (input.action !== "deny" && input.action !== "reject") return false
  if (input.protocol !== "any" && input.protocol !== "tcp") return false
  return portMatches(input.port, sshPort)
}

function isProtectedSshRule(rule: FirewallRule, sshPort: number): boolean {
  if (rule.direction !== "IN") return false
  if (rule.action !== "ALLOW" && rule.action !== "LIMIT") return false
  const port = String(sshPort)
  return rule.to === port || rule.to.startsWith(`${port}/`) || rule.to.startsWith(`${port} `)
}

export const addRule = async ({ input }: { ctx: Context; input: AddRuleInput }) => {
  const conn = await connections.get(input.cid)
  const sshPort = conn?.port || 22
  if (isBlockingSshInput(input, sshPort)) {
    throw new Error(`Cannot ${input.action} inbound TCP traffic on active SSH port ${sshPort} because it would lock you out of the server.`)
  }

  const parts = ["$SUDO ufw", input.action, input.direction]
  if (input.protocol !== "any") parts.push("proto", input.protocol)
  parts.push("from", input.from || "any", "to", "any")
  if (input.port !== "any") parts.push("port", input.port)
  if (input.comment) parts.push("comment", shellEscape(input.comment))

  const cmd = `${sudoPrefix()}; ${parts.join(" ")}`
  const result = await ssh.exec(input.cid, cmd, { timeoutMs: 15_000 })
  if (result.exitCode !== 0) throw new Error(result.stderr.trim() || result.stdout.trim() || "Failed to add firewall rule")

  await invalidateCache(input.cid)
  return { ok: true, output: result.stdout.trim() }
}

export const deleteRule = async ({ input }: { ctx: Context; input: DeleteRuleInput }) => {
  const conn = await connections.get(input.cid)
  const sshPort = conn?.port || 22
  const statusResult = await ssh.exec(input.cid, execScriptCommand(STATUS_SCRIPT), { timeoutMs: 15_000 })
  if (statusResult.exitCode === 0 && statusResult.stdout) {
    const parsed = parseStatusOutput(statusResult.stdout, sshPort, { status: "idle", exitCode: null, output: "" })
    const targetRule = parsed.rules.find(r => r.number === input.ruleNumber)
    if (targetRule && isProtectedSshRule(targetRule, sshPort)) throw new Error(`Cannot delete rule #${input.ruleNumber} because it protects your active SSH port (${sshPort}).`)
  }

  const cmd = `${sudoPrefix()}; $SUDO ufw --force delete ${input.ruleNumber}`
  const result = await ssh.exec(input.cid, cmd, { timeoutMs: 15_000 })
  if (result.exitCode !== 0) throw new Error(result.stderr.trim() || result.stdout.trim() || `Failed to delete rule #${input.ruleNumber}`)

  await invalidateCache(input.cid)
  return { ok: true }
}

export const reset = async ({ input }: { ctx: Context; input: ResetFirewallInput }) => {
  const cmd = `${sudoPrefix()}; $SUDO ufw --force reset`
  const result = await ssh.exec(input.cid, cmd, { timeoutMs: 15_000 })
  if (result.exitCode !== 0) throw new Error(result.stderr.trim() || result.stdout.trim() || "Failed to reset firewall")

  await invalidateCache(input.cid)
  return { ok: true }
}
