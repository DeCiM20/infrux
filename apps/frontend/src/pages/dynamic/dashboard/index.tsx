import { ArrowDownUp, Cpu, HardDrive, MemoryStick, RefreshCw, Rocket, Server, ShieldCheck } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { CopyButton } from "~/components/extra/copy-button"
import { PageHeading } from "~/components/extra/page-heading"
import { Badge } from "~/components/extra/status-badge"
import { Tooltip } from "~/components/extra/tooltip"
import { Button } from "~/components/ui/button"
import { Card, CardContent, CardHeader } from "~/components/ui/card"
import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"
import { DashboardLoader } from "./loader"

function formatGb(bytes: number): string {
  return (bytes / 1024 ** 3).toFixed(1)
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  if (days > 0) return `${days} days, ${hours} hours`
  const mins = Math.floor((seconds % 3600) / 60)
  return `${hours} hours, ${mins} mins`
}

function formatRate(bytesPerSec: number): { value: string; unit: string } {
  if (bytesPerSec >= 1024 * 1024) return { value: (bytesPerSec / (1024 * 1024)).toFixed(2), unit: "MB/s" }
  if (bytesPerSec >= 1024) return { value: (bytesPerSec / 1024).toFixed(1), unit: "KB/s" }
  return { value: String(Math.round(bytesPerSec)), unit: "B/s" }
}

export default function Overview() {
  const navigate = useNavigate()
  const { active, cid } = useWorkspace()
  const utils = api.useUtils()

  const { data: metrics, isLoading, isFetching, isError, error } = api.analytics.metrics.useQuery({ cid }, { refetchInterval: 300_000, retry: false })

  async function handleForceRefresh() {
    const fresh = await utils.analytics.metrics.fetch({ cid, force: true })
    utils.analytics.metrics.setData({ cid }, fresh)
  }

  if (isError) {
    return (
      <>
        <PageHeading title="Overview" description="Your infrastructure, at a glance.">
          <Button variant="secondary" onClick={handleForceRefresh} disabled={isFetching}>
            <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
            Retry
          </Button>
        </PageHeading>
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">Failed to fetch metrics: {error?.message ?? "SSH connection error"}</div>
      </>
    )
  }

  if (isLoading || !metrics) return <DashboardLoader />

  const net_rate = formatRate(metrics.network.rxBytesPerSec + metrics.network.txBytesPerSec)
  const outbound_rate = formatRate(metrics.network.txBytesPerSec)

  return (
    <>
      <PageHeading title="Overview" description="Your infrastructure, at a glance.">
        <Button variant="secondary" onClick={handleForceRefresh} disabled={isFetching}>
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
        <Button variant="default" onClick={() => navigate("/deployments")}>
          <Rocket size={15} />
          Deploy project
        </Button>
      </PageHeading>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 border-b">
          <div className="flex items-center gap-3.5">
            <div className="relative flex size-11 items-center justify-center rounded-lg border bg-muted text-muted-foreground">
              <Server size={22} strokeWidth={1.5} />
              <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-card bg-primary" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span>{active.name}</span>
                <Badge>Connected</Badge>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                <span>{active.host}</span>
                <CopyButton value={active.host} label="Copy server IP" />
                <span>·</span>
                <span>{active.username}</span>
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border bg-muted/50 px-3 py-1 text-xs font-medium text-foreground">
            <span className="size-2 animate-pulse rounded-full bg-primary" />
            All systems operational
          </div>
        </CardHeader>

        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Kernel</div>
            <div className="font-mono text-xs font-medium text-foreground">{metrics.system.kernel}</div>
          </div>

          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Architecture</div>
            <div className="font-mono text-xs font-medium text-foreground">{metrics.system.arch}</div>
          </div>

          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Uptime</div>
            <div className="font-mono text-xs font-medium text-foreground">{formatUptime(metrics.system.uptimeSeconds)}</div>
          </div>

          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Connection</div>
            <div className="flex items-center gap-1.5 font-mono text-xs font-medium text-foreground">
              <ShieldCheck size={13} className="text-primary" />
              SSH · Port {active.port}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Cpu size={15} />
                CPU usage
              </span>
              <Tooltip text="CPU usage cached for 5 minutes">
                <span className="rounded border px-1.5 py-0.5 text-xs">Live</span>
              </Tooltip>
            </div>
            <div className="flex items-baseline gap-1.5 pt-1 text-2xl font-semibold tracking-tight tabular-nums">
              <span>{metrics.cpu.usagePercent.toFixed(1)}</span>
              <span className="text-xs font-normal text-muted-foreground">%</span>
            </div>
            <div className="text-xs text-muted-foreground">Live utilization</div>
            <div className="border-t pt-2 text-xs text-muted-foreground">Kernel {metrics.system.kernel}</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <MemoryStick size={15} />
                Memory
              </span>
              <Tooltip text="Memory usage cached for 5 minutes">
                <span className="rounded border px-1.5 py-0.5 text-xs">Live</span>
              </Tooltip>
            </div>
            <div className="flex items-baseline gap-1.5 pt-1 text-2xl font-semibold tracking-tight tabular-nums">
              <span>{formatGb(metrics.memory.usedBytes)}</span>
              <span className="text-xs font-normal text-muted-foreground">/ {formatGb(metrics.memory.totalBytes)} GB</span>
            </div>
            <div className="text-xs text-muted-foreground">{metrics.memory.usagePercent.toFixed(1)}% used</div>
            <div className="border-t pt-2 text-xs text-muted-foreground">{formatGb(metrics.memory.availableBytes)} GB available</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <HardDrive size={15} />
                Disk usage
              </span>
              <Tooltip text="Disk usage cached for 5 minutes">
                <span className="rounded border px-1.5 py-0.5 text-xs">Live</span>
              </Tooltip>
            </div>
            <div className="flex items-baseline gap-1.5 pt-1 text-2xl font-semibold tracking-tight tabular-nums">
              <span>{formatGb(metrics.disk.usedBytes)}</span>
              <span className="text-xs font-normal text-muted-foreground">/ {formatGb(metrics.disk.totalBytes)} GB</span>
            </div>
            <div className="text-xs text-muted-foreground">{metrics.disk.usagePercent.toFixed(1)}% used</div>
            <div className="border-t pt-2 text-xs text-muted-foreground">
              {formatGb(metrics.disk.availableBytes)} GB available
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <ArrowDownUp size={15} />
                Network I/O
              </span>
              <Tooltip text="Network I/O cached for 5 minutes">
                <span className="rounded border px-1.5 py-0.5 text-xs">Live</span>
              </Tooltip>
            </div>
            <div className="flex items-baseline gap-1.5 pt-1 text-2xl font-semibold tracking-tight tabular-nums">
              <span>{net_rate.value}</span>
              <span className="text-xs font-normal text-muted-foreground">{net_rate.unit}</span>
            </div>
            <div className="text-xs text-muted-foreground">All non-loopback interfaces</div>
            <div className="border-t pt-2 text-xs text-muted-foreground">
              {outbound_rate.value} {outbound_rate.unit} outbound
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
