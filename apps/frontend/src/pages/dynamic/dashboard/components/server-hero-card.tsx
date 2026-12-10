import { cn } from "cn"
import { AlertTriangle, Box, CheckCircle2, HardDrive, ScrollText, Server, ShieldCheck, Terminal, XCircle } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { CopyButton } from "~/components/extra/copy-button"
import { Badge } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Card, CardContent, CardHeader } from "~/components/ui/card"
import { Skeleton } from "~/components/ui/skeleton"
import type { RouterOutputsClient } from "~/lib/trpc"
import { formatUptime, getThresholdLevel } from "../utils"

type SystemMetrics = RouterOutputsClient["analytics"]["metrics"]
type SetupStatus = RouterOutputsClient["setup"]["status"]

interface ServerHeroCardProps {
  active: { id: string; name: string; host: string; port: number; username: string }
  metrics?: SystemMetrics
  metricsError: boolean
  setup?: SetupStatus
  setupLoading: boolean
  registryConnected?: boolean
  stoppedContainers: number
  failedDeployments: number
}

interface HealthSummary {
  label: string
  tone: "ok" | "warn" | "error"
}

function computeHealth({ metrics, metricsError, setup, stoppedContainers, failedDeployments }: Omit<ServerHeroCardProps, "active" | "setupLoading" | "registryConnected">): HealthSummary {
  if (metricsError) return { label: "Metrics unreachable", tone: "error" }

  if (metrics) {
    const highCpu = getThresholdLevel(metrics.cpu.usagePercent) === "critical"
    const highMem = getThresholdLevel(metrics.memory.usagePercent) === "critical"
    const highDisk = getThresholdLevel(metrics.disk.usagePercent) === "critical"
    if (highCpu || highMem || highDisk) return { label: "Resource pressure detected", tone: "error" }
  }

  if (setup && (!setup.dockerInstalled || !setup.traefikRunning || !setup.ufwActive)) return { label: "Attention recommended", tone: "warn" }
  if (failedDeployments > 0 || stoppedContainers > 0) return { label: "Degraded workloads", tone: "warn" }
  return { label: "All systems operational", tone: "ok" }
}

function ReadinessPill({ label, ok, detail, onClick }: { label: string; ok: boolean; detail?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 rounded-full border bg-background px-2.5 py-1 text-xs transition-colors hover:bg-muted/70">
      {ok ? <CheckCircle2 size={12} className="text-primary" /> : <XCircle size={12} className="text-amber-500" />}
      <span className="font-medium text-foreground">{label}</span>
      {detail && <span className="font-mono text-[11px] text-muted-foreground">{detail}</span>}
    </button>
  )
}

export function ServerHeroCard({ active, metrics, metricsError, setup, setupLoading, registryConnected, stoppedContainers, failedDeployments }: ServerHeroCardProps) {
  const navigate = useNavigate()
  const health = computeHealth({ metrics, metricsError, setup, stoppedContainers, failedDeployments })

  return (
    <Card className="gap-0 py-0 overflow-hidden">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 border-b py-5">
        <div className="flex items-center gap-3.5">
          <div className="relative flex size-11 items-center justify-center rounded-xl border bg-muted/60 text-muted-foreground">
            <Server size={22} strokeWidth={1.5} />
            <span className={cn("absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-card", health.tone === "error" ? "bg-destructive" : health.tone === "warn" ? "bg-amber-500" : "bg-primary")} />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              <span>{active.name}</span>
              <Badge tone="green">Connected</Badge>
              {metrics?.system.hostname && <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] font-normal text-muted-foreground">{metrics.system.hostname}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-muted-foreground">
              <span>{active.host}</span>
              <CopyButton value={active.host} label="Copy server IP" />
              <span>·</span>
              <span>{active.username}</span>
              {metrics?.system.os && (
                <>
                  <span>·</span>
                  <span className="font-sans">{metrics.system.os}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium", health.tone === "error" ? "border-destructive/30 bg-destructive/10 text-destructive" : health.tone === "warn" ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400" : "bg-muted/50 text-foreground")}>
            {health.tone === "ok" ? <span className="size-2 animate-pulse rounded-full bg-primary" /> : <AlertTriangle size={12} />}
            {health.label}
          </div>
        </div>
      </CardHeader>

      <CardContent className="grid grid-cols-2 gap-4 py-4 sm:grid-cols-4">
        <div className="space-y-1">
          <div className="text-xs text-muted-foreground">Kernel</div>
          <div className="font-mono text-xs font-medium text-foreground">{metrics ? metrics.system.kernel : <Skeleton className="h-4 w-28" />}</div>
        </div>

        <div className="space-y-1">
          <div className="text-xs text-muted-foreground">Architecture</div>
          <div className="font-mono text-xs font-medium text-foreground">{metrics ? `${metrics.system.arch} · ${metrics.system.cores} vCPU` : <Skeleton className="h-4 w-24" />}</div>
        </div>

        <div className="space-y-1">
          <div className="text-xs text-muted-foreground">Uptime</div>
          <div className="font-mono text-xs font-medium text-foreground">{metrics ? formatUptime(metrics.system.uptimeSeconds) : <Skeleton className="h-4 w-20" />}</div>
        </div>

        <div className="space-y-1">
          <div className="text-xs text-muted-foreground">Connection</div>
          <div className="flex items-center gap-1.5 font-mono text-xs font-medium text-foreground">
            <ShieldCheck size={13} className="text-primary" />
            SSH · Port {active.port}
          </div>
        </div>
      </CardContent>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/25 px-6 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Stack:</span>
          {setupLoading ? (
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-24 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          ) : (
            <>
              <ReadinessPill label="Docker" ok={Boolean(setup?.dockerInstalled)} detail={setup?.dockerVersion || undefined} onClick={() => navigate("/containers")} />
              <ReadinessPill label="Traefik" ok={Boolean(setup?.traefikRunning)} detail={setup?.traefikRunning ? "up" : "off"} onClick={() => navigate("/deployments")} />
              <ReadinessPill label="Firewall" ok={Boolean(setup?.ufwActive)} detail={setup?.ufwActive ? "UFW" : "off"} onClick={() => navigate("/firewall")} />
              <ReadinessPill label="Registry" ok={Boolean(registryConnected)} onClick={() => navigate("/settings")} />
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs" onClick={() => navigate("/terminal")}>
            <Terminal size={13} />
            Terminal
          </Button>
          <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs" onClick={() => navigate("/logs")}>
            <ScrollText size={13} />
            Logs
          </Button>
          <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs" onClick={() => navigate("/images")}>
            <HardDrive size={13} />
            Images
          </Button>
          <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs" onClick={() => navigate("/projects")}>
            <Box size={13} />
            Projects
          </Button>
        </div>
      </div>
    </Card>
  )
}
