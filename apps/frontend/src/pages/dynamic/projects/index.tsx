import { ChevronDown, ChevronRight, FolderClosed, Play, RefreshCw, Rocket, RotateCw, Square, Trash2 } from "lucide-react"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Menu } from "~/components/extra/action-menu"
import { ConfirmDialog } from "~/components/extra/confirm-dialog"
import { Empty } from "~/components/extra/empty-state"
import { ErrorState } from "~/components/extra/error-state"
import { ContainerIcon } from "~/components/extra/icons"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { SearchInput } from "~/components/extra/search-input"
import { DockerSetupGate } from "~/components/extra/setup-gate"
import { Status } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Card, CardContent, CardHeader } from "~/components/ui/card"
import { useWorkspace } from "~/context/workspace"
import { api, type RouterOutputsClient } from "~/lib/trpc"
import { FileEditorModal } from "./components/file-editor-modal"
import { ProjectExpanded } from "./components/project-expanded"
import { ProjectsLoader } from "./loader"

type ProjectItem = RouterOutputsClient["projects"]["list"][number]

function getComposeStateTone(state: string): string {
  const s = state.toLowerCase()
  if (s === "running" || s === "up") return "bg-emerald-500"
  if (s === "paused" || s === "restarting" || s === "created") return "bg-amber-500"
  if (s === "exited" || s === "dead" || s === "removing") return "bg-rose-500"
  return "bg-muted-foreground/50"
}

function ComposeStatusPills({ status }: { status: string }) {
  const parts = status.split(",").map(s => s.trim()).filter(Boolean)

  if (parts.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {parts.map(part => {
        const match = /^([a-zA-Z_-]+)\((\d+)\)$/.exec(part)
        if (!match) {
          return (
            <span key={part} className="inline-flex items-center rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              {part}
            </span>
          )
        }

        const [, label = "", count = "0"] = match
        return (
          <span key={part} className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            <span className={`size-1.5 rounded-full ${getComposeStateTone(label)}`} />
            <span>{label}</span>
            <span className="font-mono text-foreground/85 tabular-nums">{count}</span>
          </span>
        )
      })}
    </div>
  )
}

export default function Projects() {
  return (
    <DockerSetupGate title="Projects" description="Manage Docker Compose stacks registered on this server.">
      <ProjectsContent />
    </DockerSetupGate>
  )
}

function ProjectsContent() {
  const navigate = useNavigate()
  const { cid } = useWorkspace()
  const utils = api.useUtils()

  const { data: projects, isLoading, isFetching, isError, error } = api.projects.list.useQuery({ cid }, { retry: false })

  const actionMutation = api.projects.action.useMutation()

  const [query, setQuery] = useState("")
  const [expanded, setExpanded] = useState<string[]>([])
  const [editing, setEditing] = useState<{ name: string; path: string } | null>(null)
  const [downTarget, setDownTarget] = useState<ProjectItem | null>(null)

  async function refreshList(force = true) {
    const fresh = await utils.projects.list.fetch({ cid, force })
    utils.projects.list.setData({ cid }, fresh)
  }

  if (isLoading) return <ProjectsLoader />

  if (isError || !projects) {
    return (
      <>
        <PageHeading title="Projects" description="Manage Docker Compose stacks registered on this server.">
          <Button variant="secondary" onClick={() => refreshList(true)} disabled={isFetching}>
            <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
            Retry
          </Button>
        </PageHeading>
        <ErrorState title="Failed to fetch projects" message={error?.message} onRetry={() => refreshList(true)} retrying={isFetching} />
      </>
    )
  }

  const visible = projects.filter(p => `${p.name} ${p.directory}`.toLowerCase().includes(query.toLowerCase()))

  function toggleExpand(name: string) {
    setExpanded(prev => (prev.includes(name) ? prev.filter(x => x !== name) : [...prev, name]))
  }

  async function handleAction(project: ProjectItem, action: "start" | "stop" | "restart" | "down") {
    try {
      await actionMutation.mutateAsync({ cid, project: project.name, action })
      toast.success(`Project ${project.name}: ${action} completed`)
      await refreshList(true)
      await utils.projects.services.invalidate({ cid, project: project.name })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to ${action} ${project.name}`)
    }
  }

  return (
    <>
      <PageHeading title="Projects" description="Manage Docker Compose stacks in your applications directory.">
        <Button variant="secondary" onClick={() => refreshList(true)} disabled={isFetching}>
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
      </PageHeading>

      <Panel>
        <div className="pb-4">
          <SearchInput value={query} onChange={setQuery} placeholder="Search projects..." className="w-full max-w-xs" />
        </div>

        {visible.length === 0 ? (
          <Empty
            icon={<FolderClosed size={18} />}
            title="No projects found"
            description="No project directories found on this server. Create a new deployment to set up a project."
            action={
              <Button variant="default" onClick={() => navigate("/deployments/new")}>
                <Rocket size={14} />
                New deployment
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3">
            {visible.map(p => {
              const isOpen = expanded.includes(p.name)
              return (
                <Card key={p.name} className="py-0">
                  <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 py-4">
                    <button type="button" className="flex items-center gap-3 text-left" onClick={() => toggleExpand(p.name)}>
                      {isOpen ? <ChevronDown size={16} className="text-muted-foreground" /> : <ChevronRight size={16} className="text-muted-foreground" />}
                      <ContainerIcon />
                      <div>
                        <div className="flex items-center gap-2 text-sm font-medium tracking-wide">
                          <span>{p.name}</span>
                          <Status status={p.status} />
                        </div>
                        <div className="font-mono text-[10px] tracking-wider mt-1 text-muted-foreground">
                          {p.directory}
                          {p.composeFile ? `/${p.composeFile}` : ""}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2">
                      <ComposeStatusPills status={p.composeStatus} />
                      <Menu
                        items={[
                          { label: p.status === "Running" ? "Stop" : "Start", icon: p.status === "Running" ? <Square size={14} /> : <Play size={14} />, disabled: actionMutation.isPending || !p.composeFile, onClick: () => handleAction(p, p.status === "Running" ? "stop" : "start") },
                          { label: "Restart", icon: <RotateCw size={14} />, disabled: actionMutation.isPending || !p.composeFile, onClick: () => handleAction(p, "restart") },
                          { label: "Compose down", icon: <Trash2 size={14} />, danger: true, separator: true, disabled: actionMutation.isPending || !p.composeFile, onClick: () => setDownTarget(p) },
                        ]}
                      />
                    </div>
                  </CardHeader>
                  {isOpen && (
                    <CardContent className="border-t py-4">
                      <ProjectExpanded cid={cid} name={p.name} onOpenFile={path => setEditing({ name: p.name, path })} />
                    </CardContent>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </Panel>

      <FileEditorModal cid={cid} target={editing} onClose={() => setEditing(null)} />

      <ConfirmDialog
        open={Boolean(downTarget)}
        onOpenChange={open => !open && setDownTarget(null)}
        title="Compose Down Project?"
        description={`This will stop and remove all containers and networks for "${downTarget?.name}".`}
        confirmLabel="Compose down"
        loading={actionMutation.isPending}
        onConfirm={async () => {
          if (!downTarget) return
          await handleAction(downTarget, "down")
          setDownTarget(null)
        }}
      />
    </>
  )
}
