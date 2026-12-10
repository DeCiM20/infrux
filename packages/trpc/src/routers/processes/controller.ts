import { readFileSync } from "node:fs"
import path from "node:path"
import { deleteEphemeralKey, getEphemeralJson, setEphemeralJson } from "@infrux/redis"
import { ssh } from "../../services/ssh.js"
import type { Context } from "../../trpc.js"
import type { KillProcessInput, ListPortsInput, ListProcessesInput } from "./schema.js"

const LIST_SCRIPT = readFileSync(path.join(import.meta.dirname, "scripts", "list.sh"), "utf8").replaceAll("\r\n", "\n").trim()
const PORTS_SCRIPT = readFileSync(path.join(import.meta.dirname, "scripts", "ports.sh"), "utf8").replaceAll("\r\n", "\n").trim()

const CACHE_TTL_SECONDS = 10

const SYSTEM_PROCESS_NAMES = new Set([
  "systemd",
  "(sd-pam)",
  "init",
  "kthreadd",
  "dbus-daemon",
  "dbus-broker",
  "dbus-broker-lau",
  "udevd",
  "rsyslogd",
  "syslogd",
  "syslog-ng",
  "cron",
  "crond",
  "atd",
  "anacron",
  "agetty",
  "getty",
  "login",
  "sshd",
  "sshd-session",
  "sshd-auth",
  "ssh-agent",
  "sftp-server",
  "dockerd",
  "containerd",
  "runc",
  "docker-proxy",
  "ufw",
  "firewalld",
  "polkitd",
  "rtkit-daemon",
  "snapd",
  "snapfuse",
  "unattended-upgr",
  "networkd-dispat",
  "multipathd",
  "irqbalance",
  "acpid",
  "networkmanager",
  "wpa_supplicant",
  "dhclient",
  "dhcpcd",
  "chronyd",
  "ntpd",
  "rpcbind",
  "avahi-daemon",
  "modemmanager",
  "accounts-daemon",
  "udisksd",
  "upowerd",
  "thermald",
  "power-profiles-",
  "tuned",
  "fwupd",
  "boltd",
  "colord",
  "packagekitd",
  "iscsid",
  "auditd",
  "audispd",
  "rngd",
  "haveged",
  "qemu-ga",
  "vmtoolsd",
  "vgauthservice",
  "vboxservice",
  "waagent",
  "cloud-init",
  "google_guest_ag",
  "google_osconfig",
  "amazon-ssm-agen",
  "do-agent",
  "lvmetad",
  "mdadm",
  "cupsd",
  "cups-browsed",
  "bluetoothd",
  "fail2ban-server",
])

const SYSTEM_COMMAND_PREFIXES = ["/lib/systemd/", "/usr/lib/systemd/", "/usr/libexec/", "/usr/share/unattended-upgrades/", "/usr/bin/networkd-dispatcher", "/usr/bin/unattended-upgrade"]

function isSystemProcess(comm: string, command = ""): boolean {
  const lower = comm.trim().toLowerCase()
  if (!lower) return true
  if (lower.startsWith("systemd-") || lower.startsWith("containerd-") || lower.startsWith("kworker") || lower.startsWith("sshd-") || lower.startsWith("gvfs") || lower.startsWith("xdg-")) return true
  if (SYSTEM_PROCESS_NAMES.has(lower)) return true

  const cmdLower = command.trim().toLowerCase()
  if (cmdLower && SYSTEM_COMMAND_PREFIXES.some(prefix => cmdLower.startsWith(prefix))) return true

  return false
}

export interface ProcessItem {
  pid: number
  ppid: number
  user: string
  cpu: number
  mem: number
  uptime: string
  name: string
  command: string
}

export interface ListeningPortItem {
  protocol: "tcp" | "udp"
  state: string
  address: string
  port: number
  process: string
  pid: number | null
  protected: boolean
}

function parseAddressAndPort(local: string): { address: string; port: number } | null {
  const lastColon = local.lastIndexOf(":")
  if (lastColon === -1) return null
  const rawAddr = local.slice(0, lastColon)
  const port = Number.parseInt(local.slice(lastColon + 1), 10)
  if (!Number.isInteger(port) || port <= 0) return null
  const address = rawAddr.replace(/^\[|\]$/g, "") || "*"
  return { address, port }
}

export const list = async ({ input }: { ctx: Context; input: ListProcessesInput }): Promise<ProcessItem[]> => {
  const cacheKey = `${input.cid}:processes`
  if (!input.force) {
    const cached = await getEphemeralJson<ProcessItem[]>("metrics", cacheKey)
    if (cached) return cached
  }

  const res = await ssh.exec(input.cid, `sh -s <<'INFRUX_EOF'\n${LIST_SCRIPT}\nINFRUX_EOF`)
  if (res.exitCode !== 0 && !res.stdout) throw new Error(res.stderr || "Failed to list host processes")

  const items: ProcessItem[] = []
  for (const line of res.stdout.split(/\r?\n/)) {
    if (!line.trim()) continue
    const [pidStr = "", ppidStr = "", user = "", cpuStr = "0", memStr = "0", uptime = "", comm = "", command = ""] = line.split("\t")
    const pid = Number.parseInt(pidStr, 10)
    const ppid = Number.parseInt(ppidStr, 10)
    if (!Number.isInteger(pid) || pid <= 2) continue
    if (isSystemProcess(comm, command)) continue
    if (command.includes("INFRUX_EOF")) continue

    items.push({ pid, ppid: Number.isInteger(ppid) ? ppid : 0, user: user.trim() || "unknown", cpu: Number.parseFloat(cpuStr) || 0, mem: Number.parseFloat(memStr) || 0, uptime: uptime.trim() || "-", name: comm.trim(), command: command.trim() || comm.trim() })
  }

  await setEphemeralJson("metrics", cacheKey, items, CACHE_TTL_SECONDS)
  return items
}

export const ports = async ({ input }: { ctx: Context; input: ListPortsInput }): Promise<ListeningPortItem[]> => {
  const cacheKey = `${input.cid}:ports`
  if (!input.force) {
    const cached = await getEphemeralJson<ListeningPortItem[]>("metrics", cacheKey)
    if (cached) return cached
  }

  const res = await ssh.exec(input.cid, `sh -s <<'INFRUX_EOF'\n${PORTS_SCRIPT}\nINFRUX_EOF`)
  if (res.exitCode !== 0 && !res.stdout) throw new Error(res.stderr || "Failed to list listening ports")

  const items: ListeningPortItem[] = []
  const seen = new Set<string>()

  for (const line of res.stdout.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const cols = trimmed.split(/\s+/)
    const netid = (cols[0] ?? "").toLowerCase()
    if (netid !== "tcp" && netid !== "udp") continue

    const state = cols[1] ?? ""
    const local = cols[4] ?? ""
    const parsed = parseAddressAndPort(local)
    if (!parsed) continue

    const rest = cols.slice(6).join(" ")
    const procMatch = /\("([^"]+)",pid=(\d+)/.exec(rest)
    const processName = procMatch?.[1] ?? ""
    const pid = procMatch?.[2] ? Number.parseInt(procMatch[2], 10) : null
    const isProtected = pid === null || pid <= 2 || isSystemProcess(processName)

    const dedupeKey = `${netid}:${parsed.address}:${parsed.port}:${pid ?? "none"}`
    if (seen.has(dedupeKey)) continue
    seen.add(dedupeKey)

    items.push({ protocol: netid, state, address: parsed.address, port: parsed.port, process: processName || "unknown", pid, protected: isProtected })
  }

  items.sort((a, b) => a.port - b.port || a.protocol.localeCompare(b.protocol))
  await setEphemeralJson("metrics", cacheKey, items, CACHE_TTL_SECONDS)
  return items
}

export const kill = async ({ input }: { ctx: Context; input: KillProcessInput }) => {
  const inspectCmd = [`if [ ! -d "/proc/${input.pid}" ]; then echo "NOT_FOUND"; exit 0; fi`, `comm=$(cat "/proc/${input.pid}/comm" 2>/dev/null || true)`, `cg=$(cat "/proc/${input.pid}/cgroup" 2>/dev/null || true)`, `printf '%s\t%s\n' "$comm" "$cg"`].join("\n")

  const checkRes = await ssh.exec(input.cid, `sh -s <<'INFRUX_EOF'\n${inspectCmd}\nINFRUX_EOF`)
  const out = checkRes.stdout.trim()
  if (out === "NOT_FOUND" || !out) throw new Error(`Process ${input.pid} is no longer running`)

  const [comm = "", cg = ""] = out.split("\t")
  if (isSystemProcess(comm)) throw new Error(`Refusing to kill protected system process "${comm}" (PID ${input.pid})`)
  if (/docker|containerd|kubepods|lxc|libpod/i.test(cg)) throw new Error(`PID ${input.pid} belongs to a container. Stop it from the Containers page instead.`)

  const sigFlag = input.signal === "KILL" ? "-KILL" : "-TERM"
  const killCmd = `kill ${sigFlag} ${input.pid} 2>/dev/null || sudo -n kill ${sigFlag} ${input.pid}`
  const killRes = await ssh.exec(input.cid, killCmd)
  if (killRes.exitCode !== 0) throw new Error(killRes.stderr || `Failed to send SIG${input.signal} to PID ${input.pid}`)

  await Promise.all([deleteEphemeralKey("metrics", `${input.cid}:processes`), deleteEphemeralKey("metrics", `${input.cid}:ports`)])
  return { ok: true, pid: input.pid, signal: input.signal }
}
