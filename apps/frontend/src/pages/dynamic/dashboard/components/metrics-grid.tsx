import { ArrowDownUp, Cpu, HardDrive, MemoryStick } from "lucide-react"
import { ErrorState } from "~/components/extra/error-state"
import { Tooltip } from "~/components/extra/tooltip"
import { Card, CardContent } from "~/components/ui/card"
import { Skeleton } from "~/components/ui/skeleton"
import type { RouterOutputsClient } from "~/lib/trpc"
import { formatBytes, formatGb, formatRate } from "../utils"
import { Sparkline, UsageBar } from "./sparkline"

type SystemMetrics = RouterOutputsClient["analytics"]["metrics"]

interface MetricsGridProps {
  metrics?: SystemMetrics
  isLoading: boolean
  isError: boolean
  errorMessage?: string
  onRetry: () => void
  retrying: boolean
  imageCount?: number
}

function MetricsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[1, 2, 3, 4].map(i => (
        <Card key={i}>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-10" />
            </div>
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-1.5 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-3.5 w-36" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function MetricsGrid({ metrics, isLoading, isError, errorMessage, onRetry, retrying, imageCount }: MetricsGridProps) {
  if (isError) return <ErrorState title="Failed to fetch live metrics" message={errorMessage} onRetry={onRetry} retrying={retrying} />

  if (isLoading || !metrics) return <MetricsSkeleton />

  const netTotalRate = formatRate(metrics.network.rxBytesPerSec + metrics.network.txBytesPerSec)
  const inboundRate = formatRate(metrics.network.rxBytesPerSec)
  const outboundRate = formatRate(metrics.network.txBytesPerSec)

  const cpuSeries = metrics.history.map(p => p.cpu)
  const memSeries = metrics.history.map(p => p.memory)
  const netSeries = metrics.history.map(p => p.netRxBps + p.netTxBps)

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card>
        <CardContent className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Cpu size={15} />
              CPU usage
            </span>
            <Tooltip text="Load average (1m / 5m / 15m) and live CPU delta">
              <span className="rounded border px-1.5 py-0.5 font-mono text-[11px]">{metrics.system.cores} vCPU</span>
            </Tooltip>
          </div>
          <div className="flex items-baseline justify-between gap-2 pt-0.5">
            <div className="flex items-baseline gap-1 text-2xl font-semibold tracking-tight tabular-nums">
              <span>{metrics.cpu.usagePercent.toFixed(1)}</span>
              <span className="text-xs font-normal text-muted-foreground">%</span>
            </div>
            <span className="font-mono text-[11px] text-muted-foreground">
              load {metrics.cpu.load1.toFixed(2)} · {metrics.cpu.load5.toFixed(2)}
            </span>
          </div>
          <UsageBar percent={metrics.cpu.usagePercent} />
          <Sparkline values={cpuSeries} max={100} className="text-primary" height={30} />
          <div className="border-t pt-2 text-xs text-muted-foreground">
            15m load {metrics.cpu.load15.toFixed(2)} · {metrics.history.length} samples
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <MemoryStick size={15} />
              Memory
            </span>
            <Tooltip text="RAM and Swap utilization">
              <span className="rounded border px-1.5 py-0.5 font-mono text-[11px]">{metrics.memory.usagePercent.toFixed(0)}%</span>
            </Tooltip>
          </div>
          <div className="flex items-baseline justify-between gap-2 pt-0.5">
            <div className="flex items-baseline gap-1 text-2xl font-semibold tracking-tight tabular-nums">
              <span>{formatGb(metrics.memory.usedBytes)}</span>
              <span className="text-xs font-normal text-muted-foreground">/ {formatGb(metrics.memory.totalBytes)} GB</span>
            </div>
          </div>
          <UsageBar percent={metrics.memory.usagePercent} />
          <Sparkline values={memSeries} max={100} className="text-chart-3" height={30} />
          <div className="border-t pt-2 text-xs text-muted-foreground">
            {formatGb(metrics.memory.availableBytes)} GB free
            {metrics.swap.totalBytes > 0 ? ` · Swap ${metrics.swap.usagePercent.toFixed(0)}%` : ""}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <HardDrive size={15} />
              Disk usage
            </span>
            <Tooltip text={`Mounted at ${metrics.disk.mount}`}>
              <span className="rounded border px-1.5 py-0.5 font-mono text-[11px]">{metrics.disk.mount}</span>
            </Tooltip>
          </div>
          <div className="flex items-baseline justify-between gap-2 pt-0.5">
            <div className="flex items-baseline gap-1 text-2xl font-semibold tracking-tight tabular-nums">
              <span>{formatGb(metrics.disk.usedBytes)}</span>
              <span className="text-xs font-normal text-muted-foreground">/ {formatGb(metrics.disk.totalBytes)} GB</span>
            </div>
            <span className="font-mono text-[11px] text-muted-foreground">{metrics.disk.usagePercent.toFixed(1)}%</span>
          </div>
          <UsageBar percent={metrics.disk.usagePercent} />
          <div className="flex h-[30px] items-center justify-between rounded-md bg-muted/40 px-2.5 text-[11px] text-muted-foreground">
            <span>Available</span>
            <span className="font-mono font-medium text-foreground">{formatGb(metrics.disk.availableBytes)} GB</span>
          </div>
          <div className="border-t pt-2 text-xs text-muted-foreground">{typeof imageCount === "number" ? `${imageCount} Docker images stored` : `Root volume ${metrics.disk.mount}`}</div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ArrowDownUp size={15} />
              Network I/O
            </span>
            <Tooltip text="Non-loopback interface throughput">
              <span className="rounded border px-1.5 py-0.5 font-mono text-[11px]">Live</span>
            </Tooltip>
          </div>
          <div className="flex items-baseline justify-between gap-2 pt-0.5">
            <div className="flex items-baseline gap-1 text-2xl font-semibold tracking-tight tabular-nums">
              <span>{netTotalRate.value}</span>
              <span className="text-xs font-normal text-muted-foreground">{netTotalRate.unit}</span>
            </div>
            <span className="font-mono text-[11px] text-muted-foreground">
              ↓{inboundRate.value} {inboundRate.unit}
            </span>
          </div>
          <Sparkline values={netSeries} className="text-chart-2" height={38} />
          <div className="border-t pt-2 text-xs text-muted-foreground">
            ↑ {outboundRate.value} {outboundRate.unit} out · Total {formatBytes(metrics.network.rxTotalBytes + metrics.network.txTotalBytes)}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
