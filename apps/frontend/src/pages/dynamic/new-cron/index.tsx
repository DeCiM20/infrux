import { ArrowLeft, Clock, RefreshCw } from "lucide-react"
import type React from "react"
import { useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"
import { ErrorState } from "~/components/extra/error-state"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { Button } from "~/components/ui/button"
import { Skeleton } from "~/components/ui/skeleton"
import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"
import { JobDetailsCard } from "./job-details-card"
import { ScheduleCard } from "./schedule-card"
import { type CronFormState, createInitialCronState, type ManagedCronJob } from "./types"
import { buildCommandPreview, buildCronConfig, validateCronForm } from "./validation"

export default function NewCronPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const { active, cid } = useWorkspace()

  // Only fetch the cron list when editing an existing job
  const { data: cronData, isLoading, isError, error, refetch } = api.cron.list.useQuery({ cid }, { enabled: Boolean(cid && isEdit), retry: false })
  const editing = isEdit ? (cronData?.jobs.find(j => j.id === id) ?? null) : null

  // Wait for the existing job data before mounting the form so initial state is deterministic
  if (isEdit && isLoading) {
    return (
      <>
        <PageHeading title="Edit cron job" description="Loading job configuration...">
          <Button type="button" variant="outline" onClick={() => navigate("/cron")}>
            <ArrowLeft className="size-4" />
            Back to cron jobs
          </Button>
        </PageHeading>
        <Panel className="space-y-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-10 w-full max-w-md" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        </Panel>
      </>
    )
  }

  if (isEdit && isError) {
    return (
      <>
        <PageHeading title="Edit cron job" description="Could not load cron job details.">
          <Button type="button" variant="outline" onClick={() => navigate("/cron")}>
            <ArrowLeft className="size-4" />
            Back to cron jobs
          </Button>
        </PageHeading>
        <ErrorState title="Could not load crontab" message={error instanceof Error ? error.message : "Failed to read server crontab."} onRetry={() => refetch()} />
      </>
    )
  }

  if (isEdit && !editing) {
    return (
      <>
        <PageHeading title="Cron job not found" description="This cron job may have been deleted from the server.">
          <Button type="button" variant="outline" onClick={() => navigate("/cron")}>
            <ArrowLeft className="size-4" />
            Back to cron jobs
          </Button>
        </PageHeading>
        <ErrorState title="Cron job not found" message={`No managed cron job with ID "${id}" was found on this server.`} />
      </>
    )
  }

  // Keying by editing?.id guarantees fresh initial state without any useEffect syncing
  return <CronForm key={editing?.id ?? "new"} cid={cid} appsDir={active.appsDir ?? "/srv/apps"} editing={editing} />
}

function CronForm({ cid, appsDir, editing }: { cid: string; appsDir: string; editing: ManagedCronJob | null }) {
  const navigate = useNavigate()
  const utils = api.useUtils()
  const isEdit = Boolean(editing)

  const { data: containers = [] } = api.containers.list.useQuery({ cid }, { enabled: Boolean(cid), retry: false })
  const { data: projects = [] } = api.projects.list.useQuery({ cid }, { enabled: Boolean(cid), retry: false })

  const mutations = { create: api.cron.create.useMutation(), update: api.cron.update.useMutation()}

  // Initialize all form fields once from `editing` (zero useEffect syncing)
  const [state, setState] = useState<CronFormState>(() => createInitialCronState(editing))
  const [submitted, setSubmitted] = useState(false)

  // Derive default container/project without mutating state in an effect
  const effectiveContainer = state.containerName || containers[0]?.name || ""
  const effectiveProject = state.projectName || projects[0]?.name || ""
  const saving = mutations.create.isPending || mutations.update.isPending

  const errors = useMemo(() => validateCronForm(state, effectiveContainer, effectiveProject), [state, effectiveContainer, effectiveProject])
  const shownErrors = submitted ? errors : {}
  const commandPreview = useMemo(() => buildCommandPreview(state, appsDir, effectiveContainer, effectiveProject), [state, appsDir, effectiveContainer, effectiveProject])

  function updateField<K extends keyof CronFormState>(key: K, value: CronFormState[K]) {
    setState(prev => ({ ...prev, [key]: value }))
  }

  // Validate and submit create or update to the backend
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)

    const firstError = Object.values(errors)[0]
    if (firstError) {
      toast.error(firstError)
      return
    }
    if (!cid) return

    const config = buildCronConfig(state, effectiveContainer, effectiveProject)

    try {
      if (editing) {
        await mutations.update.mutateAsync({ cid, id: editing.id, name: state.name.trim(), schedule: state.schedule.trim(), type: state.type, config, enabled: state.enabled, saveLogs: state.saveLogs, preventOverlap: state.preventOverlap })
        toast.success(`Updated cron job "${state.name.trim()}"`)
      } else {
        await mutations.create.mutateAsync({ cid, name: state.name.trim(), schedule: state.schedule.trim(), type: state.type, config, enabled: state.enabled, saveLogs: state.saveLogs, preventOverlap: state.preventOverlap })
        toast.success(`Created cron job "${state.name.trim()}"`)
      }
      await utils.cron.list.invalidate({ cid })
      navigate("/cron")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save cron job")
    }
  }

  return (
    <>
      <PageHeading title={isEdit ? "Edit cron job" : "New cron job"} description="Schedule a recurring task in this server's crontab over SSH.">
        <Button type="button" variant="outline" disabled={saving} onClick={() => navigate("/cron")}>
          <ArrowLeft className="size-4" />
          Back to cron jobs
        </Button>
        <Button type="submit" form="cron-job-form" disabled={saving}>
          {saving ? <RefreshCw size={14} className="animate-spin" /> : <Clock size={14} />}
          {isEdit ? "Save changes" : "Create cron job"}
        </Button>
      </PageHeading>

      <form id="cron-job-form" noValidate onSubmit={handleSubmit} className="grid gap-6">
        <JobDetailsCard state={state} errors={shownErrors} containers={containers} projects={projects} effectiveContainer={effectiveContainer} effectiveProject={effectiveProject} onChange={updateField} />
        <ScheduleCard state={state} errors={shownErrors} commandPreview={commandPreview} onChange={updateField} />
      </form>
    </>
  )
}
