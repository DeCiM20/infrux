import { CheckCircle2, Clock3, History, RefreshCw, Rocket, RotateCcw, XCircle } from "lucide-react"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { CopyButton } from "~/components/extra/copy-button"
import { Empty } from "~/components/extra/empty-state"
import { ErrorState } from "~/components/extra/error-state"
import { Modal } from "~/components/extra/modal"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { SearchInput } from "~/components/extra/search-input"
import { Select } from "~/components/extra/select"
import { DockerSetupGate, TraefikSetupBanner } from "~/components/extra/setup-gate"
import { Spinner } from "~/components/extra/spinner"
import { Badge, Status } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"
import { DeploymentsLoader } from "./loader"

function formatDuration(ms: number | null): string {
  if (ms === null) return "-"
  if (ms < 1000) return `${ms}ms`
  const totalSec = Math.round(ms / 1000)
  if (totalSec < 60) return `${totalSec}s`
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  return `${mins}m ${secs}s`
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (diffSec < 60) return "Just now"
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
  return `${Math.floor(diffSec / 86400)}d ago`
}

function StatusIcon({ status }: { status: "In progress" | "Success" | "Failed" }) {
  if (status === "Success") return <CheckCircle2 size={15} className="text-primary" />
  if (status === "Failed") return <XCircle size={15} className="text-destructive" />
  return <Clock3 size={15} className="text-amber-400" />
}

export default function Deployments() {
  return (
    <DockerSetupGate title="Deployments" description="Trigger and track Compose deployments on this server.">
      <DeploymentsContent />
    </DockerSetupGate>
  )
}

function DeploymentsContent() {
  const navigate = useNavigate()
  const { cid } = useWorkspace()
  const utils = api.useUtils()

  const { data: deployments = [], isLoading, isFetching, isError, error, refetch } = api.deployments.list.useQuery({ cid }, { enabled: Boolean(cid), retry: false })
  const rollbackMutation = api.deployments.rollback.useMutation()

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState("All statuses")
  const [detailId, setDetailId] = useState<string | null>(null)
  const [rollingBackId, setRollingBackId] = useState<string | null>(null)

  const detail = deployments.find(d => d.id === detailId)
  const visible = deployments.filter(d => (filter === "All statuses" || d.status === filter) && `${d.projectName} ${d.version} ${d.services.map(s => `${s.identifier} ${s.image}`).join(" ")}`.toLowerCase().includes(query.toLowerCase()))

  async function handleRollback(deploymentId: string, projectName: string) {
    if (!cid) return
    setRollingBackId(deploymentId)
    try {
      await rollbackMutation.mutateAsync({ cid, deploymentId })
      await Promise.all([utils.deployments.list.invalidate({ cid }), utils.projects.list.invalidate(), utils.containers.list.invalidate()])
      toast.success(`Rolled back ${projectName}`)
    } catch (err) {
      await utils.deployments.list.invalidate({ cid })
      toast.error(err instanceof Error ? err.message : "Rollback failed")
    } finally {
      setRollingBackId(null)
    }
  }

  if (isLoading) return <DeploymentsLoader />

  if (isError) {
    return (
      <>
        <PageHeading title="Deployments" description="Trigger and track Compose deployments on this server.">
          <Button variant="secondary" disabled={isFetching} onClick={() => refetch()}>
            <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
            Retry
          </Button>
          <Button variant="default" onClick={() => navigate("/deployments/new")}>
            <Rocket size={15} />
            New deployment
          </Button>
        </PageHeading>
        <ErrorState title="Failed to load deployments" message={error?.message} onRetry={() => refetch()} retrying={isFetching} />
      </>
    )
  }

  return (
    <>
      <PageHeading title="Deployments" description="Trigger and track Compose deployments on this server.">
        <Button variant="secondary" disabled={isFetching} onClick={() => refetch()}>
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
        <Button variant="default" onClick={() => navigate("/deployments/new")}>
          <Rocket size={15} />
          New deployment
        </Button>
      </PageHeading>

      <TraefikSetupBanner />

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <SearchInput value={query} onChange={setQuery} placeholder="Search deployments..." className="w-full max-w-xs" />
          <Select value={filter} onChange={setFilter} options={["All statuses", "Success", "In progress", "Failed"]} className="w-40" />
        </div>

        {visible.length === 0 ? (
          <Empty
            icon={<History size={18} />}
            title="No deployments yet"
            description="Trigger a project deployment to see release history and rollbacks."
            action={
              <Button variant="default" onClick={() => navigate("/deployments/new")}>
                <Rocket size={14} />
                New deployment
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10" />
                <TableHead>Project</TableHead>
                <TableHead>Version</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Trigger</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Time</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map(d => {
                const isRollingBack = rollbackMutation.isPending && rollingBackId === d.id
                return (
                  <TableRow key={d.id} className="cursor-pointer" onClick={() => setDetailId(d.id)}>
                    <TableCell>
                      <StatusIcon status={d.status} />
                    </TableCell>
                    <TableCell className="font-medium text-foreground">{d.projectName}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 font-mono text-xs">
                        <Badge>{d.version}</Badge>
                        {d.previousVersion !== "-" && <span className="text-muted-foreground">← {d.previousVersion}</span>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Status status={d.status} />
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{d.trigger}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{formatDuration(d.durationMs)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground" title={new Date(d.startedAt).toLocaleString()}>
                      {formatRelativeTime(d.startedAt)}
                    </TableCell>
                    <TableCell onClick={e => e.stopPropagation()}>
                      <Button size="sm" variant="ghost" disabled={!d.composeYaml || d.status === "In progress" || rollbackMutation.isPending} onClick={() => handleRollback(d.id, d.projectName)}>
                        {isRollingBack ? <Spinner size={13} /> : <RotateCcw size={13} />}
                        Rollback
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Modal open={Boolean(detail)} onOpenChange={open => !open && setDetailId(null)} title={detail ? `${detail.projectName} · ${detail.version}` : "Deployment"}>
        {detail && (
          <div className="grid min-w-0 gap-4 text-xs">
            <div className="grid gap-2.5">
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Status</span>
                <Status status={detail.status} />
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Trigger</span>
                <span>{detail.trigger}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Duration</span>
                <span className="font-mono">{formatDuration(detail.durationMs)}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-muted-foreground">Started</span>
                <span>{new Date(detail.startedAt).toLocaleString()}</span>
              </div>
              {detail.services.length > 0 && (
                <div className="grid gap-1.5 border-b pb-2">
                  <span className="text-muted-foreground">Services</span>
                  <div className="grid gap-1">
                    {detail.services.map(s => (
                      <div key={s.identifier} className="flex items-center justify-between gap-3 font-mono text-[11px]">
                        <span className="text-foreground">{s.identifier}</span>
                        <span className="truncate text-muted-foreground">{s.image}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Tabs defaultValue="output" className="w-full min-w-0">
              <TabsList className="w-full">
                <TabsTrigger value="output">Output</TabsTrigger>
                {detail.composeYaml && <TabsTrigger value="compose">compose.yaml</TabsTrigger>}
              </TabsList>

              <TabsContent value="output" className="min-w-0 space-y-2 pt-2">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Deploy logs</span>
                  {detail.output && <CopyButton value={detail.output} label="Copy logs" />}
                </div>
                <pre className="max-h-60 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-foreground">{detail.output || "No output recorded."}</pre>
              </TabsContent>

              {detail.composeYaml && (
                <TabsContent value="compose" className="min-w-0 space-y-2 pt-2">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span className="font-mono">{detail.projectName}/compose.yaml</span>
                    <CopyButton value={detail.composeYaml} label="Copy compose.yaml" />
                  </div>
                  <pre className="max-h-60 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed text-foreground">{detail.composeYaml}</pre>
                </TabsContent>
              )}
            </Tabs>
          </div>
        )}
      </Modal>
    </>
  )
}
