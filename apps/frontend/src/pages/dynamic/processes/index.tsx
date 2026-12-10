import { Activity, Network, RefreshCw, ShieldCheck, Skull, Trash2 } from "lucide-react"
import { useMemo, useState } from "react"
import { toast } from "sonner"
import { ConfirmDialog } from "~/components/extra/confirm-dialog"
import { CountPill } from "~/components/extra/count-pill"
import { Empty } from "~/components/extra/empty-state"
import { ErrorState } from "~/components/extra/error-state"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { SearchInput } from "~/components/extra/search-input"
import { Spinner } from "~/components/extra/spinner"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Label } from "~/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"

type KillTarget = {
  pid: number
  name: string
  command?: string
}

export default function Processes() {
  const { cid, active } = useWorkspace()
  const utils = api.useUtils()

  const [tab, setTab] = useState("processes")
  const [query, setQuery] = useState("")
  const [killTarget, setKillTarget] = useState<KillTarget | null>(null)
  const [forceKill, setForceKill] = useState(false)

  const processesQuery = api.processes.list.useQuery({ cid, force: false }, { enabled: Boolean(cid), retry: false })
  const portsQuery = api.processes.ports.useQuery({ cid, force: false }, { enabled: Boolean(cid), retry: false })

  const killMutation = api.processes.kill.useMutation({
    onSuccess: async res => {
      toast.success(`Sent SIG${res.signal} to PID ${res.pid}`)
      setKillTarget(null)
      setForceKill(false)
      await Promise.all([utils.processes.list.invalidate({ cid }), utils.processes.ports.invalidate({ cid })])
    },
    onError: err => toast.error(err.message || "Failed to kill process"),
  })

  async function handleRefresh() {
    await Promise.all([utils.processes.list.fetch({ cid, force: true }).then(data => utils.processes.list.setData({ cid, force: false }, data)), utils.processes.ports.fetch({ cid, force: true }).then(data => utils.processes.ports.setData({ cid, force: false }, data))])
  }

  const processes = processesQuery.data ?? []
  const ports = portsQuery.data ?? []

  const filteredProcesses = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return processes
    return processes.filter(p => `${p.pid} ${p.name} ${p.user} ${p.command}`.toLowerCase().includes(q))
  }, [processes, query])

  const filteredPorts = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return ports
    return ports.filter(p => `${p.port} ${p.protocol} ${p.address} ${p.process} ${p.pid ?? ""}`.toLowerCase().includes(q))
  }, [ports, query])

  const topCpu = processes[0]
  const topMem = useMemo(() => [...processes].sort((a, b) => b.mem - a.mem)[0], [processes])
  const isFetching = processesQuery.isFetching || portsQuery.isFetching

  const stats = [{ label: "Third-party Processes", value: processesQuery.isLoading ? "-" : processes.length }, { label: "Listening Ports", value: portsQuery.isLoading ? "-" : ports.length }, { label: "Top CPU", value: topCpu ? topCpu.name : "-", detail: topCpu ? `${topCpu.cpu.toFixed(1)}%` : undefined }, { label: "Top Memory", value: topMem ? topMem.name : "-", detail: topMem ? `${topMem.mem.toFixed(1)}%` : undefined }]

  return (
    <>
      <PageHeading title="Processes & Ports" description={`Manage non-system host processes and listening ports on ${active.name} (${active.host}).`}>
        <Button variant="secondary" disabled={isFetching} onClick={handleRefresh}>
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
      </PageHeading>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(stat => (
          <Panel key={stat.label} className="p-4">
            <div className="text-xs text-muted-foreground">{stat.label}</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="truncate text-2xl font-semibold tracking-tight">{stat.value}</span>
              {stat.detail && <span className="shrink-0 text-xs text-muted-foreground">{stat.detail}</span>}
            </div>
          </Panel>
        ))}
      </div>

      <Panel>
        <Tabs value={tab} onValueChange={setTab} className="w-full gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              <TabsTrigger value="processes" className="gap-1.5">
                <Activity className="size-3.5" />
                Processes
                <CountPill value={processes.length} />
              </TabsTrigger>
              <TabsTrigger value="ports" className="gap-1.5">
                <Network className="size-3.5" />
                Listening Ports
                <CountPill value={ports.length} />
              </TabsTrigger>
            </TabsList>

            <SearchInput value={query} onChange={setQuery} placeholder={tab === "processes" ? "Filter by PID, name, user, command..." : "Filter by port, protocol, process..."} className="w-full max-w-xs" />
          </div>

          <TabsContent value="processes">
            {processesQuery.isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Spinner size={20} />
              </div>
            ) : processesQuery.isError ? (
              <ErrorState title="Failed to load processes" message={processesQuery.error.message} onRetry={() => processesQuery.refetch()} />
            ) : filteredProcesses.length === 0 ? (
              <Empty icon={<Activity size={18} />} title="No third-party processes found" description={query ? "No processes match your search filter." : "Only system and container processes are currently running on this host."} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-20">PID</TableHead>
                    <TableHead>Process</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead className="text-right">CPU</TableHead>
                    <TableHead className="text-right">Mem</TableHead>
                    <TableHead>Uptime</TableHead>
                    <TableHead>Command</TableHead>
                    <TableHead className="w-24 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProcesses.map(proc => (
                    <TableRow key={proc.pid}>
                      <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">{proc.pid}</TableCell>
                      <TableCell className="font-mono text-xs font-medium">{proc.name}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{proc.user}</TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">{proc.cpu.toFixed(1)}%</TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">{proc.mem.toFixed(1)}%</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">{proc.uptime}</TableCell>
                      <TableCell className="max-w-xs truncate font-mono text-[11px] text-muted-foreground" title={proc.command}>
                        {proc.command}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                          disabled={killMutation.isPending}
                          onClick={() => {
                            setForceKill(false)
                            setKillTarget({ pid: proc.pid, name: proc.name, command: proc.command })
                          }}
                        >
                          <Trash2 className="size-3.5" />
                          Kill
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TabsContent>

          <TabsContent value="ports">
            {portsQuery.isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Spinner size={20} />
              </div>
            ) : portsQuery.isError ? (
              <ErrorState title="Failed to load listening ports" message={portsQuery.error.message} onRetry={() => portsQuery.refetch()} />
            ) : filteredPorts.length === 0 ? (
              <Empty icon={<Network size={18} />} title="No listening ports found" description={query ? "No ports match your search filter." : "No active TCP or UDP listeners were detected."} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-24">Port</TableHead>
                    <TableHead className="w-24">Protocol</TableHead>
                    <TableHead>Bind Address</TableHead>
                    <TableHead>State</TableHead>
                    <TableHead>Service / Process</TableHead>
                    <TableHead className="w-24">PID</TableHead>
                    <TableHead className="w-28 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPorts.map(item => (
                    <TableRow key={`${item.protocol}-${item.address}-${item.port}-${item.pid ?? "none"}`}>
                      <TableCell className="font-mono text-xs font-semibold tabular-nums">{item.port}</TableCell>
                      <TableCell className="font-mono text-xs uppercase text-muted-foreground">{item.protocol}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{item.address}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{item.state}</TableCell>
                      <TableCell className="font-mono text-xs font-medium">{item.process}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">{item.pid ?? "-"}</TableCell>
                      <TableCell className="text-right">
                        {item.protected || item.pid === null ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/40 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                            <ShieldCheck className="size-3" />
                            System
                          </span>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                            disabled={killMutation.isPending}
                            onClick={() => {
                              setForceKill(false)
                              setKillTarget({ pid: item.pid as number, name: item.process })
                            }}
                          >
                            <Skull className="size-3.5" />
                            Kill
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TabsContent>
        </Tabs>
      </Panel>

      <ConfirmDialog
        open={Boolean(killTarget)}
        onOpenChange={open => {
          if (!open) {
            setKillTarget(null)
            setForceKill(false)
          }
        }}
        title={`Kill ${killTarget?.name ?? "process"} (PID ${killTarget?.pid ?? ""})?`}
        description={
          <div className="grid gap-3">
            <p>{killTarget?.command ? `Command: ${killTarget.command}` : "This will terminate the selected host process."}</p>
            <Label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Checkbox checked={forceKill} onCheckedChange={v => setForceKill(Boolean(v))} />
              Force kill immediately (SIGKILL / -9)
            </Label>
          </div>
        }
        confirmLabel={forceKill ? "Force kill (SIGKILL)" : "Terminate (SIGTERM)"}
        loading={killMutation.isPending}
        onConfirm={() => {
          if (!killTarget) return
          killMutation.mutate({ cid, pid: killTarget.pid, signal: forceKill ? "KILL" : "TERM" })
        }}
      />
    </>
  )
}
