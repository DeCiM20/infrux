import { cn } from "cn"
import { ArrowUpRight, Box, Container } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Badge } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { Skeleton } from "~/components/ui/skeleton"
import type { RouterOutputsClient } from "~/lib/trpc"
import { formatMemoryMb } from "../utils"

type ContainerItem = RouterOutputsClient["containers"]["list"][number]
type ProjectItem = RouterOutputsClient["projects"]["list"][number]

interface WorkloadsCardProps {
  containers?: ContainerItem[]
  projects?: ProjectItem[]
  isLoading: boolean
  isError: boolean
}

export function WorkloadsCard({ containers, projects, isLoading, isError }: WorkloadsCardProps) {
  const navigate = useNavigate()

  const runningCount = containers?.filter(c => c.status === "Running").length ?? 0
  const stoppedCount = containers?.filter(c => c.status === "Stopped").length ?? 0
  const projectCount = projects?.length ?? 0

  const topContainers = [...(containers ?? [])].sort((a, b) => {
    if (a.status !== b.status) return a.status === "Running" ? -1 : 1
    return b.cpu - a.cpu || b.memoryMb - a.memoryMb
  }).slice(0, 5)

  return (
    <Card className="gap-4">
      <CardHeader className="border-b pb-4">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Container size={16} className="text-muted-foreground" />
          Workloads & Containers
        </CardTitle>
        <CardDescription className="text-xs">{isLoading ? "Checking Docker workloads..." : `${runningCount} running · ${stoppedCount} stopped · ${projectCount} projects`}</CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => navigate("/containers")}>
            View all
            <ArrowUpRight size={13} />
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="flex items-center justify-between gap-3">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-4 w-20" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">Unable to load Docker containers. Ensure Docker is installed and running.</div>
        ) : topContainers.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-6 text-center">
            <Box size={20} className="text-muted-foreground" />
            <p className="text-xs text-muted-foreground">No containers found on this server yet.</p>
            <Button variant="secondary" size="sm" className="h-7 text-xs" onClick={() => navigate("/new-deployment")}>
              Deploy first stack
            </Button>
          </div>
        ) : (
          <div className="divide-y">
            {topContainers.map(c => (
              <div key={c.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className={cn("size-2 shrink-0 rounded-full", c.status === "Running" ? "bg-primary" : "bg-muted-foreground/40")} />
                  <div className="min-w-0">
                    <div className="truncate font-mono text-xs font-medium text-foreground">{c.name}</div>
                    <div className="truncate text-[11px] text-muted-foreground">{c.image}</div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {c.project && c.project !== "-" && (
                    <Badge tone="neutral" className="hidden sm:inline-flex font-mono text-[10px]">
                      {c.project}
                    </Badge>
                  )}
                  <div className="text-right font-mono text-xs tabular-nums">
                    <div className="text-foreground">{c.cpu.toFixed(1)}%</div>
                    <div className="text-[11px] text-muted-foreground">{formatMemoryMb(c.memoryMb)}</div>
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
