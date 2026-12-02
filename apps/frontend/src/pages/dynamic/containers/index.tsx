import { Play, Plus, RefreshCw, RotateCw, Square, Terminal, Trash2 } from "lucide-react"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Menu } from "~/components/extra/action-menu"
import { CopyButton } from "~/components/extra/copy-button"
import { Empty } from "~/components/extra/empty-state"
import { Field } from "~/components/extra/field"
import { ContainerIcon } from "~/components/extra/icons"
import { Modal } from "~/components/extra/modal"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { SearchInput } from "~/components/extra/search-input"
import { Select } from "~/components/extra/select"
import { Spinner } from "~/components/extra/spinner"
import { Status } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { useWorkspace } from "~/context/workspace"
import { api, type RouterOutputsClient } from "~/lib/trpc"
import { ContainersLoader } from "./loader"

type Container = RouterOutputsClient["containers"]["list"][number]

export default function Containers() {
  const routerNavigate = useNavigate()
  const { cid } = useWorkspace()
  const utils = api.useUtils()

  const { data: containers, isLoading, isFetching, isError, error } = api.containers.list.useQuery({ cid }, { retry: false })

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState("All statuses")
  const [selected, setSelected] = useState<string[]>([])
  const [inspectTarget, setInspectTarget] = useState<Container | null>(null)
  const [tab, setTab] = useState("Overview")
  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState("")
  const [image, setImage] = useState("")
  const [ports, setPorts] = useState("")

  const { data: inspect, isLoading: isInspectLoading } = api.containers.inspect.useQuery({ cid, containerId: inspectTarget?.id ?? "" }, { enabled: Boolean(inspectTarget), retry: false })

  const action = api.containers.action.useMutation()
  const bulk = api.containers.bulk.useMutation()
  const create = api.containers.create.useMutation()

  const busy = action.isPending || bulk.isPending || create.isPending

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
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">Failed to fetch containers: {error?.message ?? "SSH connection error"}</div>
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
      if (type === "delete") setSelected(prev => prev.filter(x => x !== c.id))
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

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || !image.trim()) return
    try {
      await create.mutateAsync({ cid, name: name.trim(), image: image.trim(), ports: ports.trim() || undefined })
      toast.success(`Created container ${name.trim()}`)
      setCreateOpen(false)
      setName("")
      setImage("")
      setPorts("")
      await refreshList(true)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create container")
    }
  }

  return (
    <>
      <PageHeading title="Containers" description="Monitor and manage the services running on your server.">
        <Button variant="secondary" onClick={() => refreshList(true)} disabled={isFetching}>
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
        <Button variant="default" onClick={() => setCreateOpen(true)}>
          <Plus size={15} />
          Create container
        </Button>
      </PageHeading>

      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span>
          <strong className="text-foreground">{containers.length}</strong> total containers
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-primary" />
          <strong className="text-foreground">{running}</strong> running
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-muted-foreground" />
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
          <Empty
            title="No containers found"
            description="No containers match your current filter on this server."
            action={
              <Button variant="default" onClick={() => setCreateOpen(true)}>
                <Plus size={14} />
                Create container
              </Button>
            }
          />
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
                    <Menu
                      items={[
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
                          label: "Delete",
                          icon: <Trash2 size={14} />,
                          danger: true,
                          separator: true,
                          disabled: busy,
                          onClick: () => handleAction(c, "delete"),
                        },
                      ]}
                    />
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
            <Tabs value={tab} onValueChange={setTab} className="w-full">
              <TabsList className="w-full">
                <TabsTrigger value="Overview">Overview</TabsTrigger>
                <TabsTrigger value="Environment">Environment ({inspect.env.length})</TabsTrigger>
                <TabsTrigger value="Mounts">Mounts ({inspect.mounts.length})</TabsTrigger>
              </TabsList>

              <TabsContent value="Overview" className="grid gap-3 pt-3 text-xs">
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-muted-foreground">Container ID</span>
                  <span className="inline-flex items-center gap-1.5 font-mono">
                    {inspect.id.slice(0, 12)}
                    <CopyButton value={inspect.id} />
                  </span>
                </div>
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-muted-foreground">Image</span>
                  <span className="font-mono">{inspect.image}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-muted-foreground">Command</span>
                  <span className="max-w-65 truncate font-mono">{inspect.command}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-muted-foreground">Networks</span>
                  <span className="font-mono">{inspect.networks.join(", ") || "—"}</span>
                </div>
                <div className="flex items-center justify-between border-b pb-2">
                  <span className="text-muted-foreground">Ports</span>
                  <span className="font-mono">{inspect.ports.join(", ") || "—"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Restarts</span>
                  <span className="font-mono">{inspect.restartCount}</span>
                </div>
              </TabsContent>

              <TabsContent value="Environment" className="max-h-72 space-y-2 overflow-auto pt-3 text-xs">
                {inspect.env.length === 0 ? (
                  <p className="text-muted-foreground">No environment variables.</p>
                ) : (
                  inspect.env.map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-3 border-b pb-1.5 font-mono">
                      <span className="text-muted-foreground">{k}</span>
                      <span className="truncate text-foreground">{v}</span>
                    </div>
                  ))
                )}
              </TabsContent>

              <TabsContent value="Mounts" className="max-h-72 space-y-2 overflow-auto pt-3 text-xs">
                {inspect.mounts.length === 0 ? (
                  <p className="text-muted-foreground">No volume mounts.</p>
                ) : (
                  inspect.mounts.map((m, idx) => (
                    <div key={idx} className="space-y-0.5 border-b pb-2 font-mono">
                      <div className="truncate text-foreground">{m.source}</div>
                      <div className="truncate text-muted-foreground">
                        → {m.destination} ({m.rw ? "rw" : "ro"})
                      </div>
                    </div>
                  ))
                )}
              </TabsContent>
            </Tabs>
          ))}
      </Modal>

      <Modal open={createOpen} onOpenChange={setCreateOpen} title="Create container">
        <form onSubmit={handleCreate} className="grid gap-4">
          <Field label="Container name">
            <Input required placeholder="web-app" value={name} onChange={e => setName(e.target.value)} />
          </Field>
          <Field label="Image">
            <Input required placeholder="nginx:alpine" value={image} onChange={e => setImage(e.target.value)} />
          </Field>
          <Field label="Ports (optional)" hint="Comma-separated, e.g. 8080:80">
            <Input placeholder="8080:80" value={ports} onChange={e => setPorts(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={create.isPending}>
              {create.isPending && <Spinner size={14} />}
              Create
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
