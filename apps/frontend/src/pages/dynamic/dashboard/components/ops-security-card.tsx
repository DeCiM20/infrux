import { ArrowUpRight, CalendarClock, Flame, Network } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Badge } from "~/components/extra/status-badge"
import { Card, CardContent } from "~/components/ui/card"
import { Skeleton } from "~/components/ui/skeleton"
import type { RouterOutputsClient } from "~/lib/trpc"

type CronListResponse = RouterOutputsClient["cron"]["list"]
type FirewallStatusResponse = RouterOutputsClient["firewall"]["status"]
type PortItem = RouterOutputsClient["processes"]["ports"][number]

interface OpsSecurityCardProps {
  firewall?: FirewallStatusResponse
  firewallLoading: boolean
  cron?: CronListResponse
  cronLoading: boolean
  ports?: PortItem[]
  portsLoading: boolean
}

export function OpsSecurityCard({ firewall, firewallLoading, cron, cronLoading, ports, portsLoading }: OpsSecurityCardProps) {
  const navigate = useNavigate()

  const enabledCronCount = cron?.jobs.filter(j => j.enabled).length ?? 0
  const totalCronCount = (cron?.jobs.length ?? 0) + (cron?.unmanaged.length ?? 0)

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Card role="button" tabIndex={0} onClick={() => navigate("/firewall")} onKeyDown={e => e.key === "Enter" && navigate("/firewall")} className="cursor-pointer transition-colors hover:bg-muted/30">
        <CardContent className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Flame size={14} />
              Firewall (UFW)
            </div>
            {firewallLoading ? (
              <Skeleton className="h-5 w-28" />
            ) : (
              <div className="flex items-center gap-2">
                <Badge tone={firewall?.active ? "green" : "amber"}>{firewall?.installed ? (firewall.active ? "Active" : "Inactive") : "Not installed"}</Badge>
                {firewall?.active && (
                  <span className="font-mono text-xs text-muted-foreground">
                    {firewall.rules.length} {firewall.rules.length === 1 ? "rule" : "rules"}
                  </span>
                )}
              </div>
            )}
            <div className="text-[11px] text-muted-foreground">{firewall?.defaultIncoming ? `Default incoming: ${firewall.defaultIncoming}` : "Manage inbound & outbound rules"}</div>
          </div>
          <ArrowUpRight size={14} className="shrink-0 text-muted-foreground" />
        </CardContent>
      </Card>

      <Card role="button" tabIndex={0} onClick={() => navigate("/cron")} onKeyDown={e => e.key === "Enter" && navigate("/cron")} className="cursor-pointer transition-colors hover:bg-muted/30">
        <CardContent className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <CalendarClock size={14} />
              Scheduled Jobs
            </div>
            {cronLoading ? (
              <Skeleton className="h-5 w-28" />
            ) : (
              <div className="flex items-center gap-2">
                <Badge tone={cron?.serviceActive ? "green" : "neutral"}>{cron?.serviceActive ? "Running" : "Stopped"}</Badge>
                <span className="font-mono text-xs text-muted-foreground">
                  {enabledCronCount}/{totalCronCount} active
                </span>
              </div>
            )}
            <div className="text-[11px] text-muted-foreground">
              {cron?.jobs.length ?? 0} managed · {cron?.unmanaged.length ?? 0} unmanaged
            </div>
          </div>
          <ArrowUpRight size={14} className="shrink-0 text-muted-foreground" />
        </CardContent>
      </Card>

      <Card role="button" tabIndex={0} onClick={() => navigate("/processes")} onKeyDown={e => e.key === "Enter" && navigate("/processes")} className="cursor-pointer transition-colors hover:bg-muted/30">
        <CardContent className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Network size={14} />
              Listening Ports
            </div>
            {portsLoading ? (
              <Skeleton className="h-5 w-24" />
            ) : (
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-semibold tabular-nums">{ports?.length ?? 0}</span>
                <span className="text-xs text-muted-foreground">open sockets</span>
              </div>
            )}
            <div className="text-[11px] text-muted-foreground">Inspect active processes & bindings</div>
          </div>
          <ArrowUpRight size={14} className="shrink-0 text-muted-foreground" />
        </CardContent>
      </Card>
    </div>
  )
}
