import { readFileSync } from "node:fs"
import path from "node:path"
import { deleteEphemeralKey } from "@infrux/redis"
import { connections } from "@infrux/storage"
import { env } from "../../env.js"
import { ssh } from "../../services/ssh.js"
import { getVpsTaskStatus, startVpsTask, type VpsTaskState } from "../../services/vps-task.js"
import type { Context } from "../../trpc.js"
import type { RunSetupStepInput, SetupStatusInput, SetupStep } from "./schema.js"

function script(filename: string): string {
  return readFileSync(path.join(import.meta.dirname, "scripts", filename), "utf8").replaceAll("\r\n", "\n").trim()
}

const SCRIPTS = { status: script("status.sh"), bootstrap: script("bootstrap.sh"), firewall: script("firewall.sh"), traefik: script("traefik.sh") } satisfies Record<"status" | SetupStep, string>

export interface SetupTaskInfo { step: SetupStep; status: VpsTaskState; exitCode: number | null; output: string }

export interface SetupStatus { dockerInstalled: boolean; dockerVersion: string; essentialsInstalled: boolean; ufwInstalled: boolean; ufwActive: boolean; appsDirExists: boolean; traefikRunning: boolean; activeTask: SetupTaskInfo | null }

function execScriptCommand(script: string, args: (string | number)[] = []): string {
  const quotedArgs = args.map(a => `"${String(a)}"`).join(" ")
  const argClause = quotedArgs ? ` -- ${quotedArgs}` : ""
  return `sh -s${argClause} <<'INFRUX_EOF'\n${script}\nINFRUX_EOF`
}

async function resolveAppsDir(cid: string, override?: string): Promise<string> {
  if (override) return override
  const conn = await connections.get(cid)
  return conn?.appsDir ?? env.APPS_DIR
}

function getStepArgs(input: RunSetupStepInput, appsDir: string): (string | number)[] {
  switch (input.step) {
    case "bootstrap":
      return [appsDir]
    case "firewall":
      return [input.sshPort]
    case "traefik":
      if (!input.acmeEmail) throw new Error("ACME email is required to configure Traefik")
      return [appsDir, input.acmeEmail]
  }
}

export const status = async ({ input }: { ctx: Context; input: SetupStatusInput }): Promise<SetupStatus> => {
  const appsDir = await resolveAppsDir(input.cid)
  const [result, bootstrapTask, firewallTask, traefikTask] = await Promise.all([ssh.exec(input.cid, execScriptCommand(SCRIPTS.status, [appsDir])), getVpsTaskStatus(input.cid, "setup-bootstrap"), getVpsTaskStatus(input.cid, "setup-firewall"), getVpsTaskStatus(input.cid, "setup-traefik")])
  if (result.exitCode !== 0 && !result.stdout) throw new Error(`Failed to check server setup status: ${result.stderr || "unknown error"}`)
  const base = JSON.parse(result.stdout.trim()) as Omit<SetupStatus, "activeTask">

  if (traefikTask.status === "running") await deleteEphemeralKey("docker", `${input.cid}:networks`)

  if (traefikTask.status === "running") await deleteEphemeralKey("docker", `${input.cid}:networks`)

  const tasks: SetupTaskInfo[] = [{ step: "bootstrap", ...bootstrapTask }, { step: "firewall", ...firewallTask }, { step: "traefik", ...traefikTask }]
  const activeTask = tasks.find(t => t.status === "running") ?? tasks.find(t => t.status === "failed") ?? null
  return { ...base, activeTask }
}

function state(step: SetupStep, current: SetupStatus): void {
  if (step === "bootstrap" && current.dockerInstalled && current.essentialsInstalled && current.appsDirExists) throw new Error("Core server bootstrap is already completed.")
  if (step === "firewall" && current.ufwActive) throw new Error("UFW firewall is already active.")
  if (step === "traefik" && (!current.ufwInstalled || !current.ufwActive)) throw new Error("UFW firewall must be installed and active before setting up Traefik.")
  if (step === "traefik" && current.traefikRunning) throw new Error("Traefik is already running.")
}

export const run = async ({ ctx, input }: { ctx: Context; input: RunSetupStepInput }) => {
  const appsDir = await resolveAppsDir(input.cid, input.step === "bootstrap" ? input.appsDir : undefined)
  const current = await status({ ctx, input: { cid: input.cid } })
  state(input.step, current)

  const result = await startVpsTask(input.cid, `setup-${input.step}`, SCRIPTS[input.step], getStepArgs(input, appsDir))
  if (input.step === "bootstrap") await connections.update(input.cid, { appsDir })
  if (input.step === "traefik") await Promise.all([deleteEphemeralKey("docker", `${input.cid}:firewall`), deleteEphemeralKey("docker", `${input.cid}:networks`)])
  console.info(`[setup] run cid=${input.cid} step=${input.step} appsDir=${appsDir}${input.step === "firewall" ? ` sshPort=${input.sshPort}` : ""} started=${result.started} alreadyRunning=${result.alreadyRunning}`)

  return { ok: true, step: input.step, started: result.started, alreadyRunning: result.alreadyRunning }
}
