import { AlertTriangle, Download, Lock, Plus, Power, PowerOff, RefreshCw, RotateCcw, Shield, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Empty } from "~/components/extra/empty-state"
import { ErrorState } from "~/components/extra/error-state"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { SearchInput } from "~/components/extra/search-input"
import { Select } from "~/components/extra/select"
import { Spinner } from "~/components/extra/spinner"
import { Status, Badge as StatusBadge } from "~/components/extra/status-badge"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "~/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"
import { useWorkspace } from "~/context/workspace"
import { api, type RouterOutputsClient } from "~/lib/trpc"
import { FirewallLoader } from "./loader"

type FirewallRule = RouterOutputsClient["firewall"]["status"]["rules"][number]
type FirewallPolicy = "allow" | "deny" | "reject"

const ACTION_TONE: Record<FirewallRule["action"], "green" | "amber" | "red"> = { ALLOW: "green", LIMIT: "amber", DENY: "red", REJECT: "red" }

export default function FirewallPage() {
  const navigate = useNavigate()
  const { active, cid } = useWorkspace()
  const utils = api.useUtils()

  const { data, isLoading, isFetching, isError, error, refetch } = api.firewall.status.useQuery({ cid }, { enabled: Boolean(cid), retry: false, refetchInterval: query => (query.state.data?.installTask.status === "running" ? 2500 : false) })

  const mutations = { install: api.firewall.install.useMutation(), toggle: api.firewall.toggle.useMutation(), set: api.firewall.set.useMutation(), delete: api.firewall.delete.useMutation(), reset: api.firewall.reset.useMutation() }

  const [query, setQuery] = useState("")
  const [actionFilter, setActionFilter] = useState("All")
  const [directionFilter, setDirectionFilter] = useState("All")
  const [resetOpen, setResetOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<FirewallRule | null>(null)
  const [deletingNumber, setDeletingNumber] = useState<number | null>(null)

  async function refreshStatus(force = true) {
    await utils.firewall.status.invalidate({ cid })
    if (force) await refetch()
  }

  async function handleInstall() {
    try {
      const res = await mutations.install.mutateAsync({ cid })
      await refreshStatus()
      if (res.alreadyRunning) toast.info("UFW installation is already running in the background")
      else toast.success("Started UFW installation in the background")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to start UFW installation")
    }
  }

  async function handleToggle(enabled: boolean) {
    try {
      await mutations.toggle.mutateAsync({ cid, enabled })
      await refreshStatus()
      toast.success(enabled ? `Firewall enabled (SSH :${data?.sshPort ?? 22} protected)` : "Firewall disabled")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to ${enabled ? "enable" : "disable"} firewall`)
    }
  }

  async function handlePolicyChange(direction: "incoming" | "outgoing", policy: FirewallPolicy) {
    try {
      await mutations.set.mutateAsync({ cid, direction, policy })
      await refreshStatus()
      toast.success(`Default ${direction} policy set to ${policy}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update default policy")
    }
  }

  function isSshRule(rule: FirewallRule): boolean {
    const port = String(data?.sshPort ?? 22)
    return rule.direction === "IN" && (rule.to === port || rule.to.startsWith(`${port}/`))
  }

  async function executeDelete(rule: FirewallRule) {
    setDeletingNumber(rule.number)
    try {
      await mutations.delete.mutateAsync({ cid, ruleNumber: rule.number })
      await refreshStatus()
      setDeleteTarget(null)
      toast.success(`Deleted rule #${rule.number}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete rule")
    } finally {
      setDeletingNumber(null)
    }
  }

  async function handleReset() {
    try {
      await mutations.reset.mutateAsync({ cid })
      await refreshStatus()
      setResetOpen(false)
      toast.success("Firewall rules reset and UFW disabled")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reset firewall")
    }
  }

  if (isLoading) return <FirewallLoader />

  if (isError || !data) {
    return (
      <>
        <PageHeading title="Firewall" description={`Manage UFW firewall rules and policies for ${active.name} (${active.host}).`}>
          <Button variant="secondary" disabled={isFetching} onClick={() => refetch()}>
            <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
            Retry
          </Button>
        </PageHeading>
        <ErrorState title="Could not load firewall status" message={error instanceof Error ? error.message : "Failed to inspect UFW over SSH."} onRetry={() => refetch()} retrying={isFetching} />
      </>
    )
  }

  const installing = mutations.install.isPending || data.installTask.status === "running"
  const installFailed = data.installTask.status === "failed"

  if (!data.installed) {
    return (
      <>
        <PageHeading title="Firewall" description={`Manage UFW firewall rules and policies for ${active.name} (${active.host}).`}>
          <Button variant="secondary" disabled={isFetching} onClick={() => refetch()}>
            <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
            Refresh
          </Button>
        </PageHeading>
        <Panel className="space-y-4">
          <Empty
            icon={<Shield size={22} />}
            title={installing ? "Installing UFW on this server..." : installFailed ? "UFW installation failed" : "UFW is not installed on this server"}
            description={installing ? "UFW is being installed and configured in the background. SSH access on your server port will be allowed automatically." : `Install Uncomplicated Firewall (UFW) to control incoming and outgoing traffic on ${active.name}. SSH port ${data.sshPort} will be allowed automatically.`}
            action={
              <Button disabled={installing} onClick={handleInstall}>
                {installing ? <RefreshCw size={15} className="animate-spin" /> : <Download size={15} />}
                {installing ? "Installing UFW..." : installFailed ? "Retry install" : "Install & enable UFW"}
              </Button>
            }
          />
          {data.installTask.output && <pre className="max-h-64 overflow-auto rounded-md border bg-black/40 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground">{data.installTask.output}</pre>}
        </Panel>
      </>
    )
  }

  const rules = data.rules
  const visibleRules = rules.filter(rule => {
    const matchesAction = actionFilter === "All" || rule.action === actionFilter
    const matchesDirection = directionFilter === "All" || rule.direction === directionFilter
    const matchesQuery = `${rule.number} ${rule.to} ${rule.action} ${rule.direction} ${rule.from} ${rule.comment}`.toLowerCase().includes(query.toLowerCase())
    return matchesAction && matchesDirection && matchesQuery
  })

  const stats = [{ label: "Firewall Status", value: data.active ? "Active" : "Inactive", isStatus: true }, { label: "Active Rules", value: rules.length, isStatus: false }, { label: "Default Incoming", value: data.defaultIncoming ?? "-", isStatus: false }, { label: "Default Outgoing", value: data.defaultOutgoing ?? "-", isStatus: false }]

  const busy = mutations.toggle.isPending || mutations.set.isPending || mutations.reset.isPending

  return (
    <>
      <PageHeading title="Firewall" description={`Manage UFW firewall rules and policies for ${active.name} (${active.host}).`}>
        <Button variant="secondary" disabled={isFetching} onClick={() => refetch()}>
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
        <Button variant={data.active ? "outline" : "secondary"} disabled={busy} onClick={() => handleToggle(!data.active)}>
          {mutations.toggle.isPending ? <Spinner size={14} /> : data.active ? <PowerOff size={14} /> : <Power size={14} />}
          {data.active ? "Disable" : "Enable"}
        </Button>
        <Button onClick={() => navigate("/firewall/new")}>
          <Plus size={15} />
          Add rule
        </Button>
      </PageHeading>

      {!data.active && (
        <Panel className="border-amber-500/30 bg-amber-500/5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <AlertTriangle size={16} className="shrink-0 text-amber-400" />
              <span>UFW is installed but currently inactive. Enable the firewall to enforce rules - SSH port {data.sshPort} will be allowed automatically.</span>
            </div>
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => handleToggle(true)}>
              {mutations.toggle.isPending ? <Spinner size={13} /> : <ShieldCheck size={13} />}
              Enable firewall
            </Button>
          </div>
        </Panel>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(stat => (
          <Panel key={stat.label} className="p-4">
            <div className="text-xs text-muted-foreground">{stat.label}</div>
            {stat.isStatus ? (
              <div className="mt-2">
                <Status status={String(stat.value)} />
              </div>
            ) : (
              <div className="mt-1 text-2xl font-semibold capitalize tracking-tight">{stat.value}</div>
            )}
          </Panel>
        ))}
      </div>

      {data.active && (
        <Panel className="py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">Default Incoming</span>
                <Select
                  value={data.defaultIncoming ?? "deny"}
                  onChange={v => handlePolicyChange("incoming", v as FirewallPolicy)}
                  options={[{ value: "deny", label: "Deny" }, { value: "reject", label: "Reject" }, { value: "allow", label: "Allow" }]}
                  className="h-8 w-28 text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">Default Outgoing</span>
                <Select
                  value={data.defaultOutgoing ?? "allow"}
                  onChange={v => handlePolicyChange("outgoing", v as FirewallPolicy)}
                  options={[{ value: "allow", label: "Allow" }, { value: "deny", label: "Deny" }, { value: "reject", label: "Reject" }]}
                  className="h-8 w-28 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="gap-1.5 font-mono text-xs">
                <Lock size={11} className="text-primary" />
                SSH :{data.sshPort} protected
              </Badge>
              <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" disabled={busy} onClick={() => setResetOpen(true)}>
                <RotateCcw size={13} />
                Reset rules
              </Button>
            </div>
          </div>
        </Panel>
      )}

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <SearchInput value={query} onChange={setQuery} placeholder="Search port, IP, or comment..." className="w-full max-w-xs" />
          <div className="flex items-center gap-2">
            <Select
              value={actionFilter}
              onChange={setActionFilter}
              options={[{ value: "All", label: "All actions" }, { value: "ALLOW", label: "Allow" }, { value: "LIMIT", label: "Limit" }, { value: "DENY", label: "Deny" }, { value: "REJECT", label: "Reject" }]}
              className="w-32"
            />
            <Select
              value={directionFilter}
              onChange={setDirectionFilter}
              options={[{ value: "All", label: "All directions" }, { value: "IN", label: "Inbound" }, { value: "OUT", label: "Outbound" }]}
              className="w-36"
            />
          </div>
        </div>

        {visibleRules.length === 0 ? (
          <Empty
            icon={<ShieldCheck size={22} />}
            title={!data.active ? "Firewall is currently inactive" : rules.length === 0 ? "No firewall rules configured" : "No matching firewall rules"}
            description={!data.active ? "Enable UFW above to view and manage active numbered rules." : rules.length === 0 ? "Add your first rule to control access to ports and services." : "Try adjusting your search query or filters."}
            action={
              data.active && rules.length === 0 ? (
                <Button onClick={() => navigate("/firewall/new")}>
                  <Plus size={15} />
                  Add rule
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14">#</TableHead>
                <TableHead>Port / Target</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Direction</TableHead>
                <TableHead>Source / Destination</TableHead>
                <TableHead>Comment</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleRules.map(rule => (
                <TableRow key={rule.number}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{rule.number}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <code className="font-mono text-xs font-medium">{rule.to.replace(/\s*\(v6\)/i, "")}</code>
                      {rule.v6 && (
                        <Badge variant="outline" className="text-[10px]">
                          IPv6
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge tone={ACTION_TONE[rule.action]}>{rule.action}</StatusBadge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      {rule.direction}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{rule.from.replace(/\s*\(v6\)/i, "")}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{rule.comment || "-"}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon-sm" title="Delete rule" className="text-destructive hover:text-destructive" disabled={deletingNumber === rule.number} onClick={() => (isSshRule(rule) ? setDeleteTarget(rule) : executeDelete(rule))}>
                      {deletingNumber === rule.number ? <Spinner size={14} /> : <Trash2 size={14} />}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={open => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="size-4 text-destructive" />
              Delete SSH Firewall Rule?
            </DialogTitle>
            <DialogDescription>
              Rule #{deleteTarget?.number} ({deleteTarget?.to}) appears to match your active SSH port ({data.sshPort}). Deleting it could lock you out of {active.name} unless another rule allows SSH.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={deletingNumber !== null} onClick={() => deleteTarget && executeDelete(deleteTarget)}>
              {deletingNumber !== null && <Spinner size={14} />}
              Delete anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="size-4 text-destructive" />
              Reset All Firewall Rules?
            </DialogTitle>
            <DialogDescription>This will remove all UFW rules and disable the firewall on {active.name}. You can re-enable it at any time.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" disabled={mutations.reset.isPending} onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={mutations.reset.isPending} onClick={handleReset}>
              {mutations.reset.isPending && <Spinner size={14} />}
              Reset firewall
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
