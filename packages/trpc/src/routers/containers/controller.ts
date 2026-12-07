import { readFileSync } from "node:fs"
import path from "node:path"
import { deleteEphemeralKey, getEphemeralJson, setEphemeralJson } from "@infrux/redis"
import { ssh } from "../../services/ssh.js"
import type { Context } from "../../trpc.js"
import type { BulkContainerActionInput, ContainerActionInput, ContainerFilesInput, ContainerLogsInput, InspectContainerInput, ListContainersInput, ReadContainerFileInput, WriteContainerFileInput } from "./schema.js"

const LIST_SCRIPT = readFileSync(path.join(import.meta.dirname, "scripts", "list.sh"), "utf8").replaceAll("\r\n", "\n").trim()

const LIST_CACHE_TTL_SECONDS = 15

export interface ContainerItem {
  id: string
  name: string
  image: string
  status: "Running" | "Stopped"
  state: string
  ports: string
  cpu: number
  memoryMb: number
  created: string
  project: string
}

export interface ContainerInspect {
  id: string
  name: string
  image: string
  status: string
  created: string
  restartCount: number
  command: string
  ports: string[]
  networks: string[]
  env: [string, string][]
  mounts: { source: string; destination: string; mode: string; rw: boolean }[]
}

function parseMemoryMb(memUsageRaw: string): number {
  // Format from docker stats: "86.2MiB / 7.77GiB" or "1.2GiB / 8GiB"
  const usedPart = memUsageRaw.split("/")[0]?.trim() ?? ""
  const match = /^([\d.]+)\s*(B|KiB|KB|MiB|MB|GiB|GB)$/i.exec(usedPart)
  if (!match) return 0

  const val = Number(match[1])
  const unit = match[2]!.toLowerCase()
  if (unit === "b") return Math.round(val / (1024 * 1024))
  if (unit === "kib" || unit === "kb") return Math.round(val / 1024)
  if (unit === "gib" || unit === "gb") return Math.round(val * 1024)
  return Math.round(val)
}

function formatPorts(ports: string): string {
  if (!ports.trim()) return "-"
  // Turn "0.0.0.0:80->80/tcp, :::80->80/tcp" into concise unique mappings
  const parts = ports.split(",").map(p => p.trim().replace(/^0\.0\.0\.0:/, "").replace(/^:::/, "")).filter(Boolean)
  return [...new Set(parts)].join(", ") || "-"
}

export const list = async ({ input }: { ctx: Context; input: ListContainersInput }): Promise<ContainerItem[]> => {
  const cacheKey = `${input.cid}:containers`
  if (!input.force) {
    const cached = await getEphemeralJson<ContainerItem[]>("docker", cacheKey)
    if (cached) return cached
  }

  const res = await ssh.exec(input.cid, `sh -s <<'INFRUX_EOF'\n${LIST_SCRIPT}\nINFRUX_EOF`)
  if (res.exitCode !== 0 && !res.stdout) throw new Error(res.stderr || "Failed to list Docker containers")

  const lines = res.stdout.split(/\r?\n/)
  let section: "PS" | "STATS" | "" = ""
  const statsMap = new Map<string, { cpu: number; memoryMb: number }>()
  const psRows: Array<{ ID?: string; Names?: string; Image?: string; State?: string; Ports?: string; RunningFor?: string; Labels?: string }> = []

  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed === "=== PS ===") {
      section = "PS"
      continue
    }
    if (trimmed === "=== STATS ===") {
      section = "STATS"
      continue
    }
    if (!trimmed) continue

    if (section === "PS") psRows.push(JSON.parse(trimmed))
    else if (section === "STATS") {
      const stat = JSON.parse(trimmed) as { ID?: string; CPUPerc?: string; MemUsage?: string }
      if (stat.ID) {
        const cpu = Number((stat.CPUPerc ?? "0").replace("%", "").trim()) || 0
        const memoryMb = parseMemoryMb(stat.MemUsage ?? "")
        statsMap.set(stat.ID.trim(), { cpu, memoryMb })
      }
    }
  }

  const containers: ContainerItem[] = psRows.map(row => {
    const id = row.ID ?? ""
    const stat = statsMap.get(id) ?? statsMap.get(id.slice(0, 12))
    const state = row.State ?? ""
    const isRunning = state.toLowerCase() === "running"
    const projectLabel = (row.Labels ?? "").split(",").find(l => l.startsWith("com.docker.compose.project="))?.split("=")[1]

    return { id, name: row.Names ?? "", image: row.Image ?? "", status: isRunning ? "Running" : "Stopped", state, ports: formatPorts(row.Ports ?? ""), cpu: stat?.cpu ?? 0, memoryMb: stat?.memoryMb ?? 0, created: row.RunningFor || "-", project: projectLabel || "Standalone" }
  })

  await setEphemeralJson("docker", cacheKey, containers, LIST_CACHE_TTL_SECONDS)
  return containers
}

export const inspect = async ({ input }: { ctx: Context; input: InspectContainerInput }): Promise<ContainerInspect> => {
  const res = await ssh.exec(input.cid, `docker inspect "${input.containerId}"`)
  if (res.exitCode !== 0 || !res.stdout.trim()) throw new Error(res.stderr || `Failed to inspect container "${input.containerId}"`)

  const parsed = JSON.parse(res.stdout) as Array<{
    Id?: string
    Name?: string
    Created?: string
    RestartCount?: number
    State?: { Status?: string }
    Config?: { Image?: string; Cmd?: string[]; Entrypoint?: string[]; Env?: string[] }
    NetworkSettings?: {
      Ports?: Record<string, Array<{ HostIp?: string; HostPort?: string }> | null>
      Networks?: Record<string, unknown>
    }
    Mounts?: Array<{ Source?: string; Destination?: string; Mode?: string; RW?: boolean }>
  }>

  const raw = parsed[0]
  if (!raw) throw new Error(`Container "${input.containerId}" not found`)

  const env: [string, string][] = (raw.Config?.Env ?? []).map(entry => {
    const idx = entry.indexOf("=")
    if (idx === -1) return [entry, ""]
    return [entry.slice(0, idx), entry.slice(idx + 1)]
  })

  const ports: string[] = []
  for (const [containerPort, bindings] of Object.entries(raw.NetworkSettings?.Ports ?? {})) {
    if (!bindings || bindings.length === 0) {
      ports.push(containerPort)
      continue
    }
    for (const b of bindings) ports.push(`${b.HostPort ?? ""}->${containerPort}`)
  }

  const cmdParts = [...(raw.Config?.Entrypoint ?? []), ...(raw.Config?.Cmd ?? [])]

  return {
    id: raw.Id ?? input.containerId,
    name: (raw.Name ?? "").replace(/^\//, ""),
    image: raw.Config?.Image ?? "",
    status: raw.State?.Status ?? "unknown",
    created: raw.Created ?? "",
    restartCount: raw.RestartCount ?? 0,
    command: cmdParts.join(" ") || "-",
    ports,
    networks: Object.keys(raw.NetworkSettings?.Networks ?? {}),
    env,
    mounts: (raw.Mounts ?? []).map(m => ({ source: m.Source ?? "", destination: m.Destination ?? "", mode: m.Mode ?? "", rw: Boolean(m.RW) })),
  }
}

export const action = async ({ input }: { ctx: Context; input: ContainerActionInput }) => {
  const cmd = input.action === "delete" ? `docker rm -f "${input.containerId}"` : `docker ${input.action} "${input.containerId}"`

  const res = await ssh.exec(input.cid, cmd, { timeoutMs: 30_000 })
  if (res.exitCode !== 0) throw new Error(res.stderr || `Failed to ${input.action} container`)

  await deleteEphemeralKey("docker", `${input.cid}:containers`)
  console.info(`[containers] action cid=${input.cid} container=${input.containerId} action=${input.action}`)
  return { ok: true }
}

export const bulk = async ({ input }: { ctx: Context; input: BulkContainerActionInput }) => {
  const ids = input.containerIds.map(id => `"${id}"`).join(" ")
  const res = await ssh.exec(input.cid, `docker ${input.action} ${ids}`, { timeoutMs: 45_000 })
  if (res.exitCode !== 0) throw new Error(res.stderr || `Failed to ${input.action} selected containers`)

  await deleteEphemeralKey("docker", `${input.cid}:containers`)
  console.info(`[containers] bulk cid=${input.cid} action=${input.action} count=${input.containerIds.length}`)
  return { ok: true }
}

export interface ContainerLogLine {
  time: string
  level: "info" | "warn" | "error" | "debug"
  container: string
  message: string
}

function detectLogLevel(line: string): ContainerLogLine["level"] {
  if (/\b(err(or)?|fatal|panic|exception|fail(ed)?)\b/i.test(line)) return "error"
  if (/\b(warn(ing)?)\b/i.test(line)) return "warn"
  if (/\b(debug|trace)\b/i.test(line)) return "debug"
  return "info"
}

function parseLogLines(raw: string, container: string): ContainerLogLine[] {
  const out: ContainerLogLine[] = []
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue
    const match = /^(\d{4}-\d{2}-\d{2}T[\d:.]+Z)\s+(.*)$/.exec(line)
    const time = match ? match[1]!.slice(11, 19) : new Date().toISOString().slice(11, 19)
    const message = match ? match[2]! : line
    out.push({ time, level: detectLogLevel(message), container, message })
  }
  return out
}

export const logs = async ({ input }: { ctx: Context; input: ContainerLogsInput }): Promise<ContainerLogLine[]> => {
  if (input.containerId) {
    const res = await ssh.exec(input.cid, `docker logs --timestamps --tail ${input.tail} "${input.containerId}" 2>&1`)
    if (res.exitCode !== 0 && !res.stdout) throw new Error(res.stderr || `Failed to fetch logs for "${input.containerId}"`)
    return parseLogLines(res.stdout, input.containerId)
  }

  const cmd = `sh -c 'for c in $(docker ps --format "{{.Names}}" 2>/dev/null); do echo "=== CONTAINER:$c ==="; docker logs --timestamps --tail 40 "$c" 2>&1; done'`
  const res = await ssh.exec(input.cid, cmd)
  if (res.exitCode !== 0 && !res.stdout) throw new Error(res.stderr || "Failed to fetch container logs")

  const lines: ContainerLogLine[] = []
  let current = ""
  let buffer: string[] = []
  for (const line of res.stdout.split(/\r?\n/)) {
    const header = /^=== CONTAINER:(.+) ===$/.exec(line.trim())
    if (header) {
      if (current && buffer.length) lines.push(...parseLogLines(buffer.join("\n"), current))
      current = header[1]!
      buffer = []
    } else if (current) buffer.push(line)
  }
  if (current && buffer.length) lines.push(...parseLogLines(buffer.join("\n"), current))
  return lines.slice(-input.tail)
}

export interface ContainerFileEntry {
  name: string
  path: string
  type: "dir" | "file" | "symlink"
  size: number
}

function parseLsLine(line: string, baseDir: string): ContainerFileEntry | null {
  if (!line || line.startsWith("total ")) return null
  const match = /^([dlcbps-])\S+\s+\d+\s+\S+\s+\S+\s+(\d+)\s+\S+\s+\S+\s+\S+\s+(.+)$/.exec(line)
  if (!match) return null

  const kind = match[1]!
  const size = Number(match[2]) || 0
  let name = match[3]!.trim()
  if (kind === "l" && name.includes(" -> ")) name = name.split(" -> ")[0]!.trim()
  if (!name || name === "." || name === "..") return null

  const cleanBase = baseDir === "/" ? "" : baseDir.replace(/\/+$/, "")
  return { name, path: `${cleanBase}/${name}`, type: kind === "d" ? "dir" : kind === "l" ? "symlink" : "file", size }
}

export const files = async ({ input }: { ctx: Context; input: ContainerFilesInput }): Promise<{ path: string; entries: ContainerFileEntry[] }> => {
  const dir = path.posix.normalize(input.path)
  const res = await ssh.exec(input.cid, `docker exec "${input.containerId}" ls -lnA "${dir}"`)
  if (res.exitCode !== 0 && !res.stdout) throw new Error(res.stderr || `Failed to list "${dir}" in "${input.containerId}"`)

  const entries: ContainerFileEntry[] = []
  for (const line of res.stdout.split(/\r?\n/)) {
    const parsed = parseLsLine(line.trim(), dir)
    if (parsed) entries.push(parsed)
  }

  entries.sort((a, b) => {
    if (a.type === "dir" && b.type !== "dir") return -1
    if (a.type !== "dir" && b.type === "dir") return 1
    return a.name.localeCompare(b.name)
  })

  return { path: dir, entries }
}

export const read = async ({ input }: { ctx: Context; input: ReadContainerFileInput }): Promise<{ path: string; content: string; truncated: boolean }> => {
  const filePath = path.posix.normalize(input.path)
  const res = await ssh.exec(input.cid, `docker exec "${input.containerId}" head -c 262145 "${filePath}"`)
  if (res.exitCode !== 0 && !res.stdout) throw new Error(res.stderr || `Failed to read "${filePath}"`)
  if (res.stdout.includes("\0")) throw new Error("Binary file preview is not supported")

  const truncated = res.stdout.length > 262144
  return { path: filePath, content: truncated ? res.stdout.slice(0, 262144) : res.stdout, truncated }
}

export const write = async ({ input }: { ctx: Context; input: WriteContainerFileInput }) => {
  const filePath = path.posix.normalize(input.path)
  const b64 = Buffer.from(input.content, "utf8").toString("base64")
  const res = await ssh.exec(input.cid, `docker exec -i "${input.containerId}" sh -c 'base64 -d > "'"${filePath}"'"'`, { stdin: b64 })
  if (res.exitCode !== 0) throw new Error(res.stderr || `Failed to write "${filePath}"`)
  console.info(`[containers] file.write cid=${input.cid} container=${input.containerId} path=${filePath} bytes=${input.content.length}`)
  return { ok: true }
}
