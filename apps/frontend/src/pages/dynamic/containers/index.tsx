import { FolderOpen, Play, RefreshCw, RotateCw, Square, SquareTerminal, Terminal, Trash2 } from "lucide-react"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Menu } from "~/components/extra/action-menu"
import { ConfirmDialog } from "~/components/extra/confirm-dialog"
import { CopyButton } from "~/components/extra/copy-button"
import { CountPill } from "~/components/extra/count-pill"
import { Empty } from "~/components/extra/empty-state"
import { ErrorState } from "~/components/extra/error-state"
import { ContainerIcon } from "~/components/extra/icons"
import { Modal } from "~/components/extra/modal"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { SearchInput } from "~/components/extra/search-input"
import { Select } from "~/components/extra/select"
import { DockerSetupGate } from "~/components/extra/setup-gate"
import { Spinner } from "~/components/extra/spinner"
import { Status } from "~/components/extra/status-badge"
import { Tooltip } from "~/components/extra/tooltip"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { useWorkspace } from "~/context/workspace"
import { api, type RouterOutputsClient } from "~/lib/trpc"
import { ContainerFilesModal } from "./container-files-modal"
import { ContainerTerminalModal } from "./container-terminal-modal"
import { ContainersLoader } from "./loader"

type Container = RouterOutputsClient["containers"]["list"][number]

export default function Containers() {
  return (
    <DockerSetupGate title="Containers" description="Monitor and manage the services running on your server.">
      <ContainersContent />
    </DockerSetupGate>
  )
}

function ContainersContent() {
  const routerNavigate = useNavigate()
  const { cid } = useWorkspace()
  const utils = api.useUtils()

  const { data: containers, isLoading, isFetching, isError, error } = api.containers.list.useQuery({ cid }, { retry: false })

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState("All statuses")
  const [selected, setSelected] = useState<string[]>([])
  const [inspectTarget, setInspectTarget] = useState<Container | null>(null)
  const [terminalTarget, setTerminalTarget] = useState<string | null>(null)
  const [filesTarget, setFilesTarget] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Container | null>(null)
  const [tab, setTab] = useState("Overview")

  const { data: inspect, isLoading: isInspectLoading } = api.containers.inspect.useQuery({ cid, containerId: inspectTarget?.id ?? "" }, { enabled: Boolean(inspectTarget), retry: false })

  const action = api.containers.action.useMutation()
  const bulk = api.containers.bulk.useMutation()

  const busy = action.isPending || bulk.isPending

  async function refreshList(force = true) {
    const fresh = await utils.containers.list.fetch({ cid, force })
    utils.containers.list.setData({ cid }, fresh)
  }

  const visible = useMemo(() => {
    const list = containers ?? []
    return list.filter(c => (filter === "All statuses" || c.status === filter) && `${c.name} ${c.image} ${c.project}`.toLowerCase().includes(query.toLowerCase()))
  }, [containers, filter, query])

  if (isLoading) return <ContainersLoader />

  if (isError || !containers) {
    return (
      <>
        <PageHeading title="Containers" description="Monitor and manage the services running on your server.">
          <Button variant="secondary" onClick={() => refreshList(true)} disabled={isFetching}>
            <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
            Retry
          </Button>
        </PageHeading>
        <ErrorState title="Failed to fetch containers" message={error?.message} onRetry={() => refreshList(true)} retrying={isFetching} />
      </>
    )
  }

  const running = containers.filter(c => c.status === "Running").length
  const stopped = containers.length - running

  function toggleAll(checked: boolean) {
    setSelected(checked ? visible.map(c => c.id) : [])
  }

  function toggleOne(id: string) {
    setSelected(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  async function handleAction(c: Container, type: "start" | "stop" | "restart" | "delete") {
    try {
      await action.mutateAsync({ cid, containerId: c.id, action: type })
      toast.success(type === "delete" ? `Removed ${c.name}` : `Container ${c.name} ${type}ed`)
      if (type === "delete") {
        setSelected(prev => prev.filter(x => x !== c.id))
        setDeleteTarget(null)
      }
      await refreshList(true)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to ${type} ${c.name}`)
    }
  }

  async function handleBulkAction(action: "start" | "stop" | "restart") {
    try {
      await bulk.mutateAsync({ cid, containerIds: selected, action })
      toast.success(`${action}ed ${selected.length} containers`)
      setSelected([])
      await refreshList(true)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to ${action} containers`)
    }
  }

  const items = (c: Container) => [
    {
      label: "Inspect",
      icon: <Terminal size={14} />,
      onClick: () => {
        setTab("Overview")
        setInspectTarget(c)
      },
    },
    {
      label: c.status === "Running" ? "Stop" : "Start",
      icon: c.status === "Running" ? <Square size={14} /> : <Play size={14} />,
      disabled: busy,
      onClick: () => handleAction(c, c.status === "Running" ? "stop" : "start"),
    },
    {
      label: "Restart",
      icon: <RotateCw size={14} />,
      disabled: busy,
      onClick: () => handleAction(c, "restart"),
    },
    {
      label: "View logs",
      icon: <Terminal size={14} />,
      onClick: () => routerNavigate(`/logs?container=${encodeURIComponent(c.name)}`),
    },
    {
      label: "Terminal",
      icon: <SquareTerminal size={14} />,
      disabled: c.status !== "Running",
      onClick: () => setTerminalTarget(c.name),
    },
    {
      label: "Browse files",
      icon: <FolderOpen size={14} />,
      disabled: c.status !== "Running",
      onClick: () => setFilesTarget(c.name),
    },
    {
      label: "Delete",
      icon: <Trash2 size={14} />,
      danger: true,
      separator: true,
      disabled: busy,
      onClick: () => setDeleteTarget(c),
    },
  ]

  return (
    <>
      <PageHeading title="Containers" description="Monitor and manage the services running on your server.">
        <Button variant="secondary" onClick={() => refreshList(true)} disabled={isFetching}>
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
      </PageHeading>

      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-muted-foreground" />
          <strong className="text-foreground">{containers.length}</strong> total containers
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-primary" />
          <strong className="text-foreground">{running}</strong> running
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-destructive" />
          <strong className="text-foreground">{stopped}</strong> stopped
        </span>
      </div>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <SearchInput value={query} onChange={setQuery} placeholder="Search containers..." className="w-full max-w-xs" />
          <Select value={filter} onChange={setFilter} options={["All statuses", "Running", "Stopped"]} className="w-40" />
        </div>

        {selected.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/50 px-3 py-2 text-xs">
            <span>{selected.length} selected</span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => handleBulkAction("start")}>
                Start
              </Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => handleBulkAction("restart")}>
                Restart
              </Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => handleBulkAction("stop")}>
                Stop
              </Button>
            </div>
          </div>
        )}

        {visible.length === 0 ? (
          <Empty title="No containers found" description="No containers match your current filter on this server." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox checked={visible.length > 0 && selected.length === visible.length} onCheckedChange={v => toggleAll(Boolean(v))} aria-label="Select all containers" />
                </TableHead>
                <TableHead>Name / Image</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Ports</TableHead>
                <TableHead>CPU</TableHead>
                <TableHead>Memory</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map(c => (
                <TableRow
                  key={c.id}
                  className="cursor-pointer"
                  onClick={() => {
                    setTab("Overview")
                    setInspectTarget(c)
                  }}
                >
                  <TableCell onClick={e => e.stopPropagation()}>
                    <Checkbox checked={selected.includes(c.id)} onCheckedChange={() => toggleOne(c.id)} aria-label={`Select ${c.name}`} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <ContainerIcon />
                      <div className="flex flex-col">
                        <span className="font-medium text-foreground">{c.name}</span>
                        <span className="font-mono text-xs text-muted-foreground">{c.image}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Status status={c.status} />
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{c.ports}</TableCell>
                  <TableCell className="font-mono text-xs">{c.cpu.toFixed(1)}%</TableCell>
                  <TableCell className="font-mono text-xs">{c.memoryMb} MB</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{c.created}</TableCell>
                  <TableCell onClick={e => e.stopPropagation()}>
                    <Menu items={items(c)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Modal open={Boolean(inspectTarget)} onOpenChange={open => !open && setInspectTarget(null)} title={inspectTarget?.name || "Container"} description={inspectTarget?.image}>
        {inspectTarget &&
          (isInspectLoading || !inspect ? (
            <div className="flex items-center justify-center py-8">
              <Spinner size={20} />
            </div>
          ) : (
            <Tabs value={tab} onValueChange={setTab} className="w-full min-w-0">
              <TabsList className="w-full">
                <TabsTrigger value="Overview">Overview</TabsTrigger>
                <TabsTrigger value="Environment">
                  Environment
                  <CountPill value={inspect.env.length} />
                </TabsTrigger>
                <TabsTrigger value="Mounts">
                  Mounts
                  <CountPill value={inspect.mounts.length} />
                </TabsTrigger>
              </TabsList>

              <TabsContent value="Overview" className="grid min-w-0 gap-3 pt-3 text-xs">
                <div className="flex min-w-0 items-center justify-between gap-4 border-b pb-2">
                  <span className="shrink-0 text-muted-foreground">Container ID</span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 font-mono">
                    {inspect.id.slice(0, 12)}
                    <CopyButton value={inspect.id} />
                  </span>
                </div>
                <div className="flex min-w-0 items-center justify-between gap-4 border-b pb-2">
                  <span className="shrink-0 text-muted-foreground">Image</span>
                  <Tooltip text={inspect.image.length > 28 ? inspect.image : ""} className="max-w-xs break-all font-mono text-[11px]">
                    <span className="min-w-0 truncate text-right font-mono">{inspect.image}</span>
                  </Tooltip>
                </div>
                <div className="flex min-w-0 items-center justify-between gap-4 border-b pb-2">
                  <span className="shrink-0 text-muted-foreground">Command</span>
                  <Tooltip text={inspect.command.length > 28 ? inspect.command : ""} className="max-w-xs break-all font-mono text-[11px]">
                    <span className="min-w-0 truncate text-right font-mono">{inspect.command}</span>
                  </Tooltip>
                </div>
                <div className="flex min-w-0 items-center justify-between gap-4 border-b pb-2">
                  <span className="shrink-0 text-muted-foreground">Networks</span>
                  <Tooltip text={inspect.networks.join(", ").length > 28 ? inspect.networks.join(", ") : ""} className="max-w-xs break-all font-mono text-[11px]">
                    <span className="min-w-0 truncate text-right font-mono">{inspect.networks.join(", ") || "-"}</span>
                  </Tooltip>
                </div>
                <div className="flex min-w-0 items-center justify-between gap-4 border-b pb-2">
                  <span className="shrink-0 text-muted-foreground">Ports</span>
                  <Tooltip text={inspect.ports.join(", ").length > 28 ? inspect.ports.join(", ") : ""} className="max-w-xs break-all font-mono text-[11px]">
                    <span className="min-w-0 truncate text-right font-mono">{inspect.ports.join(", ") || "-"}</span>
                  </Tooltip>
                </div>
                <div className="flex min-w-0 items-center justify-between gap-4">
                  <span className="shrink-0 text-muted-foreground">Restarts</span>
                  <span className="font-mono">{inspect.restartCount}</span>
                </div>
              </TabsContent>

              <TabsContent value="Environment" className="max-h-72 min-w-0 space-y-2 overflow-x-hidden overflow-y-auto pt-3 pr-1 text-xs">
                {inspect.env.length === 0 ? (
                  <p className="text-muted-foreground">No environment variables.</p>
                ) : (
                  inspect.env.map(([k, v]) => (
                    <div key={k} className="flex min-w-0 items-center justify-between gap-4 border-b pb-1.5 font-mono">
                      <Tooltip text={k.length > 24 ? k : ""} className="max-w-xs break-all font-mono text-[11px]">
                        <span className="max-w-[45%] shrink-0 truncate text-muted-foreground">{k}</span>
                      </Tooltip>
                      <Tooltip text={v.length > 24 ? v : ""} className="max-w-xs break-all font-mono text-[11px]">
                        <span className="min-w-0 flex-1 truncate text-right text-foreground">{v}</span>
                      </Tooltip>
                    </div>
                  ))
                )}
              </TabsContent>

              <TabsContent value="Mounts" className="max-h-72 min-w-0 space-y-2 overflow-x-hidden overflow-y-auto pt-3 pr-1 text-xs">
                {inspect.mounts.length === 0 ? (
                  <p className="text-muted-foreground">No volume mounts.</p>
                ) : (
                  inspect.mounts.map((m, idx) => (
                    <div key={idx} className="min-w-0 space-y-0.5 border-b pb-2 font-mono">
                      <Tooltip text={m.source.length > 40 ? m.source : ""} className="max-w-xs break-all font-mono text-[11px]">
                        <div className="truncate text-foreground">{m.source}</div>
                      </Tooltip>
                      <Tooltip text={m.destination.length > 40 ? `${m.destination} (${m.rw ? "rw" : "ro"})` : ""} className="max-w-xs break-all font-mono text-[11px]">
                        <div className="truncate text-muted-foreground">
                          → {m.destination} ({m.rw ? "rw" : "ro"})
                        </div>
                      </Tooltip>
                    </div>
                  ))
                )}
              </TabsContent>
            </Tabs>
          ))}
      </Modal>

      <ContainerTerminalModal cid={cid} containerName={terminalTarget} open={Boolean(terminalTarget)} onOpenChange={open => !open && setTerminalTarget(null)} />
      <ContainerFilesModal cid={cid} containerName={filesTarget} open={Boolean(filesTarget)} onOpenChange={open => !open && setFilesTarget(null)} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={open => !open && setDeleteTarget(null)}
        title="Delete Container?"
        description={`This will permanently remove container "${deleteTarget?.name}" (${deleteTarget?.image}) from this host.`}
        confirmLabel="Delete container"
        loading={action.isPending}
        onConfirm={() => {
          if (deleteTarget) return handleAction(deleteTarget, "delete")
        }}
      />
    </>
  )
}
