import { FileText, Pause, Play, RefreshCw, Save, Trash2 } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { type AutoDeployConfig, AutoDeployConfigFields, AutoDeployCronGuard, AutoDeployInfo, DEFAULT_AUTO_DEPLOY_CONFIG } from "~/components/extra/auto-deploy"
import { Spinner } from "~/components/extra/spinner"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "~/components/ui/dialog"
import { api } from "~/lib/trpc"

export function ProjectAutoDeployTab({ cid, project }: { cid: string; project: string }) {
  const utils = api.useUtils()
  const { data: cronData, isLoading, isFetching, refetch } = api.cron.list.useQuery({ cid }, { enabled: Boolean(cid), retry: false })

  const mutations = { create: api.cron.create.useMutation(), update: api.cron.update.useMutation(), toggle: api.cron.toggle.useMutation(), delete: api.cron.delete.useMutation(), run: api.cron.run.useMutation() }

  const existingJob = cronData?.jobs.find(j => j.type === "auto-deploy" && j.config.projectName === project)

  const [config, setConfig] = useState<AutoDeployConfig>(DEFAULT_AUTO_DEPLOY_CONFIG)
  const [logsOpen, setLogsOpen] = useState(false)
  const [runResult, setRunResult] = useState<{ exitCode: number; output: string; durationMs: number } | null>(null)

  const logsQuery = api.cron.logs.useQuery({ cid, id: existingJob?.id ?? "", tail: 200 }, { enabled: Boolean(cid && existingJob && logsOpen), retry: false })

  useEffect(() => {
    if (!existingJob) {
      setConfig(DEFAULT_AUTO_DEPLOY_CONFIG)
      return
    }
    setConfig({ enabled: existingJob.enabled, schedule: existingJob.schedule, autoRollback: existingJob.config.autoRollback !== false })
  }, [existingJob])

  const cronInstalled = Boolean(cronData?.installed)
  const cronActive = Boolean(cronData?.serviceActive)
  const cronReady = cronInstalled && cronActive
  const isMutating = Object.values(mutations).some(m => m.isPending)

  async function invalidateCron() {
    await utils.cron.list.invalidate({ cid })
    await refetch()
  }

  async function handleSave() {
    if (!cronReady) {
      toast.error("Install and start cron on the Cron Jobs page first.")
      return
    }
    const jobConfig = { projectName: project, autoRollback: config.autoRollback }

    try {
      if (existingJob) {
        await mutations.update.mutateAsync({ cid, id: existingJob.id, name: `Auto-deploy ${project}`, schedule: config.schedule, type: "auto-deploy", config: jobConfig, enabled: existingJob.enabled, saveLogs: true, preventOverlap: true })
        toast.success(`Updated auto-deploy settings for ${project}`)
      } else {
        await mutations.create.mutateAsync({ cid, name: `Auto-deploy ${project}`, schedule: config.schedule, type: "auto-deploy", config: jobConfig, enabled: true, saveLogs: true, preventOverlap: true })
        toast.success(`Auto-deploy enabled for ${project}`)
      }
      await invalidateCron()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save auto-deploy configuration")
    }
  }

  async function handleToggle() {
    if (!existingJob) return
    try {
      await mutations.toggle.mutateAsync({ cid, id: existingJob.id, enabled: !existingJob.enabled })
      await invalidateCron()
      toast.success(`${existingJob.enabled ? "Paused" : "Resumed"} auto-deploy for ${project}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to toggle auto-deploy")
    }
  }

  async function handleDelete() {
    if (!existingJob) return
    try {
      await mutations.delete.mutateAsync({ cid, id: existingJob.id })
      await invalidateCron()
      toast.success(`Removed auto-deploy job for ${project}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove auto-deploy")
    }
  }

  async function handleRunNow() {
    if (!existingJob) return
    try {
      const res = await mutations.run.mutateAsync({ cid, id: existingJob.id })
      setRunResult(res)
      if (res.exitCode === 0) toast.success(`Auto-deploy check completed in ${res.durationMs}ms`)
      else toast.error(`Auto-deploy check exited with code ${res.exitCode}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to run auto-deploy check")
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
        <Spinner size={14} />
        Checking cron and auto-deploy status...
      </div>
    )
  }

  return (
    <div className="grid gap-4">
      <AutoDeployCronGuard installed={cronInstalled} serviceActive={cronActive} isLoading={isLoading} onRefresh={() => refetch()} isRefreshing={isFetching} />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/20 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-foreground">Status:</span>
          {!existingJob ? (
            <Badge variant="outline">Not configured</Badge>
          ) : existingJob.enabled ? (
            <Badge variant="default">Active ({existingJob.schedule})</Badge>
          ) : (
            <Badge variant="secondary">Paused ({existingJob.schedule})</Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {existingJob && (
            <>
              <Button type="button" size="sm" variant="outline" disabled={isMutating || !cronReady} onClick={handleRunNow}>
                <RefreshCw size={13} className={mutations.run.isPending ? "animate-spin" : ""} />
                Check &amp; deploy now
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={isMutating} onClick={() => setLogsOpen(true)}>
                <FileText size={13} />
                Logs
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={isMutating || !cronReady} onClick={handleToggle}>
                {existingJob.enabled ? <Pause size={13} /> : <Play size={13} />}
                {existingJob.enabled ? "Pause" : "Resume"}
              </Button>
              <Button type="button" size="sm" variant="ghost" className="text-destructive hover:text-destructive" disabled={isMutating} onClick={handleDelete}>
                <Trash2 size={13} />
                Remove
              </Button>
            </>
          )}
        </div>
      </div>

      <AutoDeployConfigFields value={config} onChange={setConfig} disabled={!cronReady || isMutating} />

      <div className="flex justify-end">
        <Button type="button" size="sm" disabled={!cronReady || isMutating} onClick={handleSave}>
          {mutations.create.isPending || mutations.update.isPending ? <Spinner size={13} /> : <Save size={13} />}
          {existingJob ? "Save auto-deploy changes" : "Enable auto-deploy"}
        </Button>
      </div>

      <AutoDeployInfo />

      <Dialog open={logsOpen} onOpenChange={setLogsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Auto-deploy logs: {project}</DialogTitle>
            <DialogDescription>Recent cron execution logs from ~/.infrux/cron/{existingJob?.id}.log</DialogDescription>
          </DialogHeader>
          {logsQuery.isLoading ? (
            <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
              <Spinner size={14} />
              Loading logs...
            </div>
          ) : (
            <pre className="max-h-96 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed text-foreground">
              {logsQuery.data?.content || "(no logs recorded yet)"}
            </pre>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(runResult)} onOpenChange={open => !open && setRunResult(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Manual auto-deploy check: {project}</DialogTitle>
            <DialogDescription>
              Exit code {runResult?.exitCode} · Completed in {runResult?.durationMs}ms
            </DialogDescription>
          </DialogHeader>
          <pre className="max-h-96 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed text-foreground">
            {runResult?.output || "(no output)"}
          </pre>
        </DialogContent>
      </Dialog>
    </div>
  )
}
