import { AlertTriangle, Clock, Download, FileText, Pause, Play, Plus, RefreshCw, Terminal, Trash2, Wrench } from "lucide-react"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { ConfirmDialog } from "~/components/extra/confirm-dialog"
import { Empty } from "~/components/extra/empty-state"
import { ErrorState } from "~/components/extra/error-state"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { SearchInput } from "~/components/extra/search-input"
import { Select } from "~/components/extra/select"
import { Status, Badge as StatusBadge } from "~/components/extra/status-badge"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "~/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"
import { useWorkspace } from "~/context/workspace"
import { api, type RouterOutputsClient } from "~/lib/trpc"
import { CronLoader } from "./loader"
import { describeCron } from "./schedule"

type ManagedCronJob = RouterOutputsClient["cron"]["list"]["jobs"][number]

// Human-friendly labels for each supported cron job type
const TYPE_LABELS: Record<ManagedCronJob["type"], string> = { "auto-deploy": "Auto Deploy", "docker-cleanup": "Docker Cleanup", "container-exec": "Container Exec", "project-action": "Project Action", http: "HTTP Trigger", custom: "Custom Shell" }

export default function CronPage() {
  const navigate = useNavigate()
  const { cid } = useWorkspace()
  const utils = api.useUtils()

  // Fetch Infrux-managed and unmanaged crontab entries; poll while background install is running
  const { data, isLoading, isFetching, isError, error, refetch } = api.cron.list.useQuery({ cid }, { enabled: Boolean(cid), retry: false, refetchInterval: query => (query.state.data?.installTask.status === "running" ? 2500 : false) })

  const mutations = { toggle: api.cron.toggle.useMutation(), delete: api.cron.delete.useMutation(), run: api.cron.run.useMutation(), install: api.cron.install.useMutation() }

  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("All")
  const [runningId, setRunningId] = useState<string | null>(null)
  const [logTarget, setLogTarget] = useState<ManagedCronJob | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ManagedCronJob | null>(null)
  const [runOutput, setRunOutput] = useState<{ title: string; exitCode: number; output: string; durationMs: number } | null>(null)

  // Load saved log output only when the user opens a job's log dialog
  const logs = api.cron.logs.useQuery({ cid, id: logTarget?.id ?? "", tail: 200 }, { enabled: Boolean(cid && logTarget), retry: false })

  const jobs = data?.jobs ?? []
  const unmanaged = data?.unmanaged ?? []

  // Filter managed jobs by status dropdown and search query
  const visibleJobs = jobs.filter(job => {
    const matchesStatus = statusFilter === "All" || (statusFilter === "Active" ? job.enabled : !job.enabled)
    const matchesQuery = `${job.name} ${job.schedule} ${job.commandPreview} ${TYPE_LABELS[job.type]}`.toLowerCase().includes(query.toLowerCase())
    return matchesStatus && matchesQuery
  })

  // Invalidate cached cron list and refetch fresh crontab data from the server
  async function refreshList() {
    await utils.cron.list.invalidate({ cid })
    await refetch()
  }

  // Pause or resume a job without removing it from crontab
  async function handleToggle(job: ManagedCronJob) {
    try {
      await mutations.toggle.mutateAsync({ cid, id: job.id, enabled: !job.enabled })
      await refreshList()
      toast.success(`${job.enabled ? "Paused" : "Resumed"} "${job.name}"`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update job")
    }
  }

  // Delete a job from crontab and remove its log file on the VPS
  async function handleDelete(job: ManagedCronJob) {
    try {
      await mutations.delete.mutateAsync({ cid, id: job.id })
      await refreshList()
      setDeleteTarget(null)
      toast.success(`Deleted "${job.name}"`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete job")
    }
  }

  // Trigger a job immediately over SSH and display its output in a dialog
  async function handleRun(job: ManagedCronJob) {
    setRunningId(job.id)
    try {
      const res = await mutations.run.mutateAsync({ cid, id: job.id })
      setRunOutput({ title: job.name, ...res })
      if (res.exitCode === 0) toast.success(`"${job.name}" completed in ${res.durationMs}ms`)
      else toast.error(`"${job.name}" exited with code ${res.exitCode}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to run job")
    } finally {
      setRunningId(null)
    }
  }

  // Install and start the system cron service on this server (detached background task)
  async function handleInstall() {
    try {
      const res = await mutations.install.mutateAsync({ cid })
      await refreshList()
      if (res.alreadyRunning) toast.info("Cron installation is already running in the background")
      else toast.success("Started cron installation in the background")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to start cron installation")
    }
  }

  if (isLoading) return <CronLoader />

  if (isError) {
    return (
      <>
        <PageHeading title="Cron Jobs" description="Schedule and monitor recurring tasks on this server's crontab.">
          <Button variant="secondary" disabled={isFetching} onClick={() => refetch()}>
            <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
            Retry
          </Button>
        </PageHeading>
        <ErrorState title="Could not load crontab" message={error instanceof Error ? error.message : "Failed to read server crontab over SSH."} onRetry={() => refetch()} retrying={isFetching} />
      </>
    )
  }

  const installing = mutations.install.isPending || data?.installTask.status === "running"
  const installFailed = data?.installTask.status === "failed"

  if (data && !data.installed) {
    return (
      <>
        <PageHeading title="Cron Jobs" description="Schedule and monitor recurring tasks on this server's crontab.">
          <Button variant="secondary" disabled={isFetching} onClick={() => refetch()}>
            <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
            Refresh
          </Button>
        </PageHeading>
        <Panel className="space-y-4">
          <Empty
            icon={<Terminal size={22} />}
            title={installing ? "Installing cron on this server..." : installFailed ? "Cron installation failed" : "Cron is not installed on this server"}
            description={installing ? "The installation is running in the background on your server. You can safely refresh or leave this page." : "Your Linux server does not have crontab installed yet. Install cron and start the background service to schedule recurring jobs."}
            action={
              <Button disabled={installing} onClick={handleInstall}>
                {installing ? <RefreshCw size={15} className="animate-spin" /> : <Download size={15} />}
                {installing ? "Installing cron..." : installFailed ? "Retry install" : "Install & enable cron"}
              </Button>
            }
          />
          {data.installTask.output && <pre className="max-h-64 overflow-auto rounded-md border bg-black/40 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground">{data.installTask.output}</pre>}
        </Panel>
      </>
    )
  }

  const active = jobs.filter(j => j.enabled).length
  const counts = { active, paused: jobs.length - active }
  const stats = [{ label: "Total jobs", value: jobs.length }, { label: "Active", value: counts.active }, { label: "Paused", value: counts.paused }, { label: "Unmanaged", value: unmanaged.length }]

  return (
    <>
      <PageHeading title="Cron Jobs" description="Schedule and monitor recurring tasks on this server's crontab.">
        <Button variant="secondary" disabled={isFetching} onClick={() => refetch()}>
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
        <Button onClick={() => navigate("/cron/new")}>
          <Plus size={15} />
          New cron job
        </Button>
      </PageHeading>

      {data && !data.serviceActive && (
        <Panel className="flex flex-wrap items-center justify-between gap-3 border-amber-500/30 bg-amber-500/5 p-4">
          <div className="flex items-center gap-2.5 text-xs">
            <AlertTriangle size={16} className="shrink-0 text-amber-400" />
            <span>The cron daemon is installed but not currently running. Scheduled jobs will not fire until the service is started.</span>
          </div>
          <Button size="sm" variant="secondary" disabled={installing} onClick={handleInstall}>
            {installing ? <RefreshCw size={13} className="animate-spin" /> : <Play size={13} />}
            {installing ? "Starting..." : "Start cron service"}
          </Button>
        </Panel>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(stat => (
          <Panel key={stat.label} className="p-4">
            <div className="text-muted-foreground text-xs">{stat.label}</div>
            <div className="mt-1 text-2xl font-semibold tracking-tight">{stat.value}</div>
          </Panel>
        ))}
      </div>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <SearchInput value={query} onChange={setQuery} placeholder="Search cron jobs..." className="w-full max-w-xs" />
          <Select value={statusFilter} onChange={setStatusFilter} options={["All", "Active", "Paused"]} className="w-36" />
        </div>

        {visibleJobs.length === 0 ? (
          <Empty
            icon={<Clock size={22} />}
            title={jobs.length === 0 ? "No cron jobs yet" : "No matching cron jobs"}
            description={jobs.length === 0 ? "Create your first scheduled task - Docker cleanup, container command, Compose action, or custom shell." : "Try adjusting your search or status filter."}
            action={
              jobs.length === 0 ? (
                <Button onClick={() => navigate("/cron/new")}>
                  <Plus size={15} />
                  New cron job
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Job</TableHead>
                <TableHead>Schedule</TableHead>
                <TableHead>Command</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleJobs.map(job => (
                <TableRow key={job.id}>
                  <TableCell>
                    <div className="font-medium">{job.name}</div>
                    <Badge variant="outline" className="mt-1 text-[10px]">
                      {TYPE_LABELS[job.type]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="text-xs font-medium">{describeCron(job.schedule)}</div>
                    <code className="text-muted-foreground font-mono text-[11px]">{job.schedule}</code>
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <code className="bg-muted/50 block truncate rounded px-2 py-1 font-mono text-[11px]" title={job.commandPreview}>
                      {job.commandPreview}
                    </code>
                  </TableCell>
                  <TableCell>
                    <Status status={job.enabled ? "Active" : "Paused"} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="ghost" size="icon-sm" title="Run now" disabled={runningId === job.id} onClick={() => handleRun(job)}>
                        {runningId === job.id ? <RefreshCw size={14} className="animate-spin" /> : <Play size={14} />}
                      </Button>
                      <Button variant="ghost" size="icon-sm" title="View logs" onClick={() => setLogTarget(job)}>
                        <FileText size={14} />
                      </Button>
                      <Button variant="ghost" size="icon-sm" title={job.enabled ? "Pause" : "Resume"} onClick={() => handleToggle(job)}>
                        {job.enabled ? <Pause size={14} /> : <Play size={14} className="text-primary" />}
                      </Button>
                      <Button variant="ghost" size="icon-sm" title="Edit" onClick={() => navigate(`/cron/${job.id}/edit`)}>
                        <Wrench size={14} />
                      </Button>
                      <Button variant="ghost" size="icon-sm" title="Delete" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(job)}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      {unmanaged.length > 0 && (
        <Panel>
          <div className="mb-3 flex items-center gap-2">
            <Terminal size={15} className="text-muted-foreground" />
            <h3 className="text-sm font-semibold">Existing Unmanaged Crontab Entries</h3>
            <StatusBadge tone="neutral">{unmanaged.length}</StatusBadge>
          </div>
          <div className="space-y-2">
            {unmanaged.map(entry => (
              <div key={entry.lineNumber} className="bg-muted/20 flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 font-mono text-xs">
                <span className="text-primary">{entry.schedule}</span>
                <span className="text-muted-foreground min-w-0 flex-1 truncate" title={entry.command}>
                  {entry.command}
                </span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <Dialog open={Boolean(logTarget)} onOpenChange={open => !open && setLogTarget(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Cron Logs - {logTarget?.name}</DialogTitle>
            <DialogDescription>Tail of ~/.infrux/cron/{logTarget?.id}.log on this server.</DialogDescription>
          </DialogHeader>
          <pre className="text-foreground max-h-96 overflow-auto rounded-lg border bg-black/40 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">{logs.isLoading ? "Loading logs..." : logs.data?.content || "No logs recorded yet."}</pre>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(runOutput)} onOpenChange={open => !open && setRunOutput(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Run Result - {runOutput?.title}</DialogTitle>
            <DialogDescription>
              Exited with code {runOutput?.exitCode} in {runOutput?.durationMs}ms.
            </DialogDescription>
          </DialogHeader>
          <pre className="text-foreground max-h-96 overflow-auto rounded-lg border bg-black/40 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">{runOutput?.output}</pre>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={open => !open && setDeleteTarget(null)}
        title="Delete Cron Job?"
        description={`This will permanently remove "${deleteTarget?.name}" from crontab and delete its saved log file on this server.`}
        confirmLabel="Delete job"
        loading={mutations.delete.isPending}
        onConfirm={() => {
          if (deleteTarget) return handleDelete(deleteTarget)
        }}
      />
    </>
  )
}
