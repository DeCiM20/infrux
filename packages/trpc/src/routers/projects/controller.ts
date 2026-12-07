import { readFileSync } from "node:fs"
import path from "node:path"
import { deleteEphemeralKey, getEphemeralJson, setEphemeralJson } from "@infrux/redis"
import { connections } from "@infrux/storage"
import { env } from "../../env.js"
import { ssh } from "../../services/ssh.js"
import type { Context } from "../../trpc.js"
import type { CreateProjectInput, ListProjectsInput, ProjectActionInput, ProjectDetailInput, ReadProjectFileInput, WriteProjectFileInput } from "./schema.js"

const LIST_SCRIPT = readFileSync(path.join(import.meta.dirname, "scripts", "list.sh"), "utf8").replaceAll("\r\n", "\n").trim()

const LIST_CACHE_TTL_SECONDS = 30

export interface ProjectItem {
  name: string
  directory: string
  composeFile: string
  status: "Running" | "Stopped" | "No compose"
  composeStatus: string
}

export interface ProjectService {
  name: string
  service: string
  image: string
  state: string
  status: "Running" | "Stopped"
  ports: string
}

export interface ProjectDetail {
  services: ProjectService[]
  files: string[]
}

async function resolveAppsDir(cid: string): Promise<string> {
  const conn = await connections.get(cid)
  return conn?.appsDir ?? env.APPS_DIR
}

async function getProjectDir(cid: string, projectName: string): Promise<string> {
  const appsDir = await resolveAppsDir(cid)
  return `${appsDir.replace(/\/+$/, "")}/${projectName}`
}

export const list = async ({ input }: { ctx: Context; input: ListProjectsInput }): Promise<ProjectItem[]> => {
  const cacheKey = `${input.cid}:projects`
  if (!input.force) {
    const cached = await getEphemeralJson<ProjectItem[]>("docker", cacheKey)
    if (cached) return cached
  }

  const appsDir = await resolveAppsDir(input.cid)
  const res = await ssh.exec(input.cid, `sh -s -- "${appsDir}" <<'INFRUX_EOF'\n${LIST_SCRIPT}\nINFRUX_EOF`)
  if (res.exitCode !== 0 && !res.stdout) throw new Error(res.stderr || "Failed to list projects")

  const lines = res.stdout.split(/\r?\n/)
  let section: "COMPOSE" | "DIRS" | "" = ""
  const composeRawLines: string[] = []
  const dirRows: Array<{ name: string; directory: string; composeFile: string }> = []

  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed === "=== COMPOSE ===") {
      section = "COMPOSE"
      continue
    }
    if (trimmed === "=== DIRS ===") {
      section = "DIRS"
      continue
    }
    if (!trimmed) continue

    if (section === "COMPOSE") composeRawLines.push(trimmed)
    else if (section === "DIRS") dirRows.push(JSON.parse(trimmed))
  }

  const composeList = JSON.parse(composeRawLines.join("") || "[]") as Array<{ Name?: string; Status?: string; ConfigFiles?: string }>
  const composeMap = new Map<string, { status: string; configFiles: string }>()
  for (const c of composeList) {
    if (c.Name) composeMap.set(c.Name, { status: c.Status ?? "", configFiles: c.ConfigFiles ?? "" })
  }

  const projects: ProjectItem[] = dirRows.map(dir => {
    const compose = composeMap.get(dir.name)
    const composeStatus = compose?.status ?? ""
    const isRunning = /running|up/i.test(composeStatus)
    const status: ProjectItem["status"] = !dir.composeFile ? "No compose" : isRunning ? "Running" : "Stopped"

    return { name: dir.name, directory: dir.directory, composeFile: dir.composeFile, status, composeStatus: composeStatus || (dir.composeFile ? "stopped" : "no compose file") }
  })

  await setEphemeralJson("docker", cacheKey, projects, LIST_CACHE_TTL_SECONDS)
  return projects
}

export const services = async ({ input }: { ctx: Context; input: ProjectDetailInput }): Promise<ProjectService[]> => {
  const projectDir = await getProjectDir(input.cid, input.project)
  const res = await ssh.exec(input.cid, `cd "${projectDir}" && docker compose ps -a --format json 2>/dev/null || true`)
  if (res.exitCode !== 0 && !res.stdout) throw new Error(res.stderr || `Failed to list services for "${input.project}"`)

  const result: ProjectService[] = []
  for (const line of res.stdout.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const parsed = JSON.parse(trimmed) as Array<{ Name?: string; Service?: string; Image?: string; State?: string; Ports?: string }> | { Name?: string; Service?: string; Image?: string; State?: string; Ports?: string }
    const rows = Array.isArray(parsed) ? parsed : [parsed]
    for (const r of rows) {
      const state = r.State ?? ""
      result.push({ name: r.Name ?? "", service: r.Service ?? r.Name ?? "", image: r.Image ?? "", state, status: state.toLowerCase() === "running" ? "Running" : "Stopped", ports: r.Ports || "-" })
    }
  }
  return result
}

export const files = async ({ input }: { ctx: Context; input: ProjectDetailInput }): Promise<string[]> => {
  const projectDir = await getProjectDir(input.cid, input.project)
  const cmd = `cd "${projectDir}" && find . -maxdepth 3 \\( -name .git -o -name node_modules -o -name dist -o -name .next -o -name data -o -name vendor \\) -prune -o -type f -print | sed "s|^\\./||" | sort | head -n 200`
  const res = await ssh.exec(input.cid, cmd)
  if (res.exitCode !== 0 && !res.stdout) throw new Error(res.stderr || `Failed to list files for "${input.project}"`)

  return res.stdout.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
}

export const read = async ({ input }: { ctx: Context; input: ReadProjectFileInput }) => {
  const filePath = `${await getProjectDir(input.cid, input.project.name)}/${input.project.path}`
  const res = await ssh.exec(input.cid, `cat "${filePath}"`)
  if (res.exitCode !== 0) throw new Error(res.stderr || `Failed to read "${input.project.path}"`)
  return { filePath: input.project.path, content: res.stdout }
}

export const write = async ({ input }: { ctx: Context; input: WriteProjectFileInput }) => {
  const filePath = `${await getProjectDir(input.cid, input.project.name)}/${input.project.path}`
  const b64 = Buffer.from(input.content, "utf8").toString("base64")
  const res = await ssh.exec(input.cid, `printf "%s" "${b64}" | base64 -d > "${filePath}"`)
  if (res.exitCode !== 0) throw new Error(res.stderr || `Failed to write "${input.project.path}"`)

  await deleteEphemeralKey("docker", `${input.cid}:projects`)
  console.info(`[projects] file.write cid=${input.cid} project=${input.project.name} path=${input.project.path} bytes=${input.content.length}`)
  return { ok: true }
}

export const action = async ({ input }: { ctx: Context; input: ProjectActionInput }) => {
  const projectDir = await getProjectDir(input.cid, input.project)
  const subCmd = input.action === "start" ? "up -d" : input.action
  const res = await ssh.exec(input.cid, `cd "${projectDir}" && docker compose ${subCmd}`, { timeoutMs: 120_000 })
  if (res.exitCode !== 0) throw new Error(res.stderr || `Failed to ${input.action} project "${input.project}"`)

  await Promise.all([deleteEphemeralKey("docker", `${input.cid}:projects`), deleteEphemeralKey("docker", `${input.cid}:containers`)])
  console.info(`[projects] action cid=${input.cid} project=${input.project} action=${input.action}`)
  return { ok: true }
}

export const create = async ({ input }: { ctx: Context; input: CreateProjectInput }) => {
  const projectDir = await getProjectDir(input.cid, input.project)
  const b64 = Buffer.from(input.composeContent, "utf8").toString("base64")
  const cmd = `sh -c 'set -e; mkdir -p "${projectDir}"; printf "%s" "${b64}" | base64 -d > "${projectDir}/docker-compose.yml"'`
  const res = await ssh.exec(input.cid, cmd)
  if (res.exitCode !== 0) throw new Error(res.stderr || `Failed to create project "${input.project}"`)

  await deleteEphemeralKey("docker", `${input.cid}:projects`)
  console.info(`[projects] create cid=${input.cid} project=${input.project}`)
  return { ok: true }
}
