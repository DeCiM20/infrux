import { readFileSync } from "node:fs"
import path from "node:path"
import { ssh } from "./ssh.js"

export type VpsTaskState = "idle" | "running" | "success" | "failed"

export interface VpsTaskStatus {
  status: VpsTaskState
  exitCode: number | null
  output: string
}

function loadScript(filename: string): string {
  return readFileSync(path.join(import.meta.dirname, "scripts", filename), "utf8").replaceAll("\r\n", "\n").trim()
}

const STATUS_SCRIPT = loadScript("task-status.sh")
const START_SCRIPT = loadScript("task-start.sh")

// Validate task keys so they map safely to filenames under ~/.infrux/tasks
function assertSafeTaskKey(taskKey: string): void {
  if (!/^[a-z0-9-]+$/.test(taskKey)) throw new Error(`Invalid task key: ${taskKey}`)
}

function shellEscape(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`
}

// Check whether a detached VPS task is running, succeeded, failed, or never ran
export async function getVpsTaskStatus(cid: string, taskKey: string, tailLines = 80): Promise<VpsTaskStatus> {
  assertSafeTaskKey(taskKey)
  const cmd = `sh -s -- ${shellEscape(taskKey)} ${tailLines} <<'INFRUX_EOF'\n${STATUS_SCRIPT}\nINFRUX_EOF`
  const res = await ssh.exec(cid, cmd)

  const lines = res.stdout.split(/\r?\n/)
  const markerIndex = lines.findIndex(l => l.startsWith("===STATE:"))
  if (markerIndex === -1) return { status: "idle", exitCode: null, output: "" }

  const marker = lines[markerIndex]!
  const match = /^===STATE:(idle|running|success|failed):([^=]*)===$/.exec(marker)
  const status = (match?.[1] as VpsTaskState | undefined) ?? "idle"
  const rawCode = match?.[2] ?? ""
  const exitCode = rawCode !== "" && !Number.isNaN(Number(rawCode)) ? Number(rawCode) : null
  const output = lines.slice(markerIndex + 1).join("\n").trim()

  return { status, exitCode, output }
}

// Launch a shell script detached on the VPS via nohup; prevents duplicate concurrent runs
export async function startVpsTask(cid: string, taskKey: string, script: string, args: (string | number)[] = []): Promise<{ started: boolean; alreadyRunning: boolean }> {
  assertSafeTaskKey(taskKey)

  const current = await getVpsTaskStatus(cid, taskKey, 1)
  if (current.status === "running") {
    console.info(`[vps-task] start cid=${cid} task=${taskKey} alreadyRunning=true`)
    return { started: false, alreadyRunning: true }
  }

  const scriptB64 = Buffer.from(script, "utf8").toString("base64")
  const quotedArgs = args.map(a => shellEscape(String(a))).join(" ")
  const argClause = quotedArgs ? ` -- ${quotedArgs}` : ""

  const cmd = `sh -s -- ${shellEscape(taskKey)} ${shellEscape(scriptB64)} ${shellEscape(argClause)} <<'INFRUX_EOF'\n${START_SCRIPT}\nINFRUX_EOF`
  const res = await ssh.exec(cid, cmd)
  if (res.exitCode !== 0) {
    console.error(`[vps-task] start failed cid=${cid} task=${taskKey}: ${res.stderr || "unknown error"}`)
    throw new Error(res.stderr || `Failed to start background task "${taskKey}"`)
  }

  console.info(`[vps-task] started cid=${cid} task=${taskKey}`)
  return { started: true, alreadyRunning: false }
}
