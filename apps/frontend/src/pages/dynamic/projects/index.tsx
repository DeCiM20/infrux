import { ChevronDown, ChevronRight, FolderClosed, Play, Plus, RefreshCw, RotateCw, Square, Trash2 } from "lucide-react"
import { useState } from "react"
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
import { CreateProjectModal } from "./components/create-project-modal"
import { FileEditorModal } from "./components/file-editor-modal"
import { ProjectExpanded } from "./components/project-expanded"
import { ProjectsLoader } from "./loader"

type ProjectItem = RouterOutputsClient["projects"]["list"][number]

export default function Projects() {
  return (
    <DockerSetupGate title="Projects" description="Manage Docker Compose stacks registered on this server.">
      <ProjectsContent />
    </DockerSetupGate>
  )
}

function ProjectsContent() {
  const { cid } = useWorkspace()
  const utils = api.useUtils()

  const { data: projects, isLoading, isFetching, isError, error } = api.projects.list.useQuery({ cid }, { retry: false })

  const actionMutation = api.projects.action.useMutation()

  const [query, setQuery] = useState("")
  const [expanded, setExpanded] = useState<string[]>([])
  const [createOpen, setCreateOpen] = useState(false)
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
        <Button variant="default" onClick={() => setCreateOpen(true)}>
          <Plus size={15} />
          New project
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
            description="No project directories found on this server."
            action={
              <Button variant="default" onClick={() => setCreateOpen(true)}>
                <Plus size={14} />
                New project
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
                      <span className="text-xs text-muted-foreground tracking-widest">{p.composeStatus}</span>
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

      <CreateProjectModal cid={cid} open={createOpen} onOpenChange={setCreateOpen} onCreated={() => refreshList(true)} />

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
