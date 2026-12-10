import { ArrowUpRight, CheckCircle2, Clock, Loader2, Rocket, XCircle } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Badge } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { Skeleton } from "~/components/ui/skeleton"
import type { RouterOutputsClient } from "~/lib/trpc"
import { formatDurationMs, formatRelativeTime } from "../utils"

type DeploymentRecord = RouterOutputsClient["deployments"]["list"][number]

interface RecentDeploymentsCardProps {
  deployments?: DeploymentRecord[]
  isLoading: boolean
}

function DeploymentStatusIcon({ status }: { status: DeploymentRecord["status"] }) {
  if (status === "Success") return <CheckCircle2 size={14} className="shrink-0 text-primary" />
  if (status === "Failed") return <XCircle size={14} className="shrink-0 text-destructive" />
  return <Loader2 size={14} className="shrink-0 animate-spin text-amber-500" />
}

export function RecentDeploymentsCard({ deployments, isLoading }: RecentDeploymentsCardProps) {
  const navigate = useNavigate()
  const recent = (deployments ?? []).slice(0, 5)

  return (
    <Card className="gap-4">
      <CardHeader className="border-b pb-4">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Rocket size={16} className="text-muted-foreground" />
          Recent Deployments
        </CardTitle>
        <CardDescription className="text-xs">{isLoading ? "Loading deployment history..." : `${deployments?.length ?? 0} recorded deployments`}</CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => navigate("/deployments")}>
            History
            <ArrowUpRight size={13} />
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="flex items-center justify-between gap-3">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        ) : recent.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-6 text-center">
            <Rocket size={20} className="text-muted-foreground" />
            <p className="text-xs text-muted-foreground">No deployments recorded for this server yet.</p>
            <Button variant="secondary" size="sm" className="h-7 text-xs" onClick={() => navigate("/new-deployment")}>
              New deployment
            </Button>
          </div>
        ) : (
          <div className="divide-y">
            {recent.map(d => (
              <div key={d.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="flex min-w-0 items-center gap-2.5">
                  <DeploymentStatusIcon status={d.status} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-mono text-xs font-medium text-foreground">{d.projectName}</span>
                      <Badge tone="neutral" className="font-mono text-[10px]">
                        {d.version}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span>{d.trigger}</span>
                      <span>·</span>
                      <span>
                        {d.services.length} {d.services.length === 1 ? "service" : "services"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 text-right font-mono text-[11px] text-muted-foreground tabular-nums">
                  <div className="text-foreground">{formatRelativeTime(d.startedAt)}</div>
                  <div className="inline-flex items-center gap-1">
                    <Clock size={10} />
                    {formatDurationMs(d.durationMs)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
