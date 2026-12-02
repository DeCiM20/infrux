import { readFileSync } from "node:fs"
import path from "node:path"
import { getEphemeralJson, setEphemeralJson } from "@servix/redis"
import { ssh } from "../../services/ssh.js"
import type { Context } from "../../trpc.js"
import type { MetricInput } from "./schema.js"

const METRICS_COMMAND = readFileSync(path.join(import.meta.dirname, "scripts", "metrics.sh"), "utf8").replaceAll("\r\n", "\n").trim()

const CACHE_TTL_SECONDS = 300 // 5 minutes
const PREV_SAMPLE_TTL_SECONDS = 600 // 10 minutes (outlives cache TTL for delta calculations)

interface RawMetricsPayload {
  kernel: string
  arch: string
  uptime: number
  memTotal: number
  memAvail: number
  cpuTot: number
  cpuIdle: number
  rx: number
  tx: number
  diskTot: number
  diskUsed: number
  diskAvail: number
  mount: string
}

interface PrevSample {
  timestampMs: number
  cpuTotal: number
  cpuIdle: number
  rxBytes: number
  txBytes: number
}

export interface SystemMetrics {
  system: { kernel: string; arch: string; uptimeSeconds: number }
  cpu: { usagePercent: number }
  memory: { totalBytes: number; usedBytes: number; availableBytes: number; usagePercent: number }
  disk: { mount: string; totalBytes: number; usedBytes: number; availableBytes: number; usagePercent: number }
  network: { rxBytesPerSec: number; txBytesPerSec: number; rxTotalBytes: number; txTotalBytes: number }
  collectedAt: string
}

function pct(used: number, total: number): number {
  return total > 0 ? Number(((used / total) * 100).toFixed(2)) : 0
}

export const metrics = async ({ input }: { ctx: Context; input: MetricInput }): Promise<SystemMetrics> => {
  const key = `${input.cid}:latest`
  if (!input.force) {
    const cached = await getEphemeralJson<SystemMetrics>("metrics", key)
    if (cached) return cached
  }

  const result = await ssh.exec(input.cid, METRICS_COMMAND, { passphrase: input.passphrase })

  if (result.exitCode !== 0 && !result.stdout) throw new Error(`Failed to collect metrics: ${result.stderr || "unknown error"}`)

  const raw = JSON.parse(result.stdout.trim()) as RawMetricsPayload
  const nowMs = Date.now()
  const prevKey = `${input.cid}:prev`
  const prev = await getEphemeralJson<PrevSample>("metrics", prevKey)

  let cpuUsagePercent = 0
  let rxBytesPerSec = 0
  let txBytesPerSec = 0

  if (prev && nowMs > prev.timestampMs) {
    const totalDelta = raw.cpuTot - prev.cpuTotal
    const idleDelta = raw.cpuIdle - prev.cpuIdle
    if (totalDelta > 0) cpuUsagePercent = pct(totalDelta - idleDelta, totalDelta)

    const elapsedSec = (nowMs - prev.timestampMs) / 1000
    if (elapsedSec > 0) {
      rxBytesPerSec = Math.max(0, Math.round((raw.rx - prev.rxBytes) / elapsedSec))
      txBytesPerSec = Math.max(0, Math.round((raw.tx - prev.txBytes) / elapsedSec))
    }
  }

  await setEphemeralJson<PrevSample>("metrics", prevKey, { timestampMs: nowMs, cpuTotal: raw.cpuTot, cpuIdle: raw.cpuIdle, rxBytes: raw.rx, txBytes: raw.tx }, PREV_SAMPLE_TTL_SECONDS)

  const memUsed = Math.max(0, raw.memTotal - raw.memAvail)
  const metrics: SystemMetrics = {
    system: { kernel: raw.kernel, arch: raw.arch, uptimeSeconds: raw.uptime },
    cpu: { usagePercent: cpuUsagePercent },
    memory: { totalBytes: raw.memTotal, usedBytes: memUsed, availableBytes: raw.memAvail, usagePercent: pct(memUsed, raw.memTotal) },
    disk: { mount: raw.mount, totalBytes: raw.diskTot, usedBytes: raw.diskUsed, availableBytes: raw.diskAvail, usagePercent: pct(raw.diskUsed, raw.diskTot) },
    network: { rxBytesPerSec, txBytesPerSec, rxTotalBytes: raw.rx, txTotalBytes: raw.tx },
    collectedAt: new Date(nowMs).toISOString(),
  }

  await setEphemeralJson("metrics", key, metrics, CACHE_TTL_SECONDS)
  return metrics
}
