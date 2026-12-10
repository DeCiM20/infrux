import { AlertTriangle, Copy, Info } from "lucide-react"
import { useEffect, useState } from "react"
import { Field } from "~/components/extra/field"
import { Badge } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Separator } from "~/components/ui/separator"
import type { ServiceConfig } from "./types"
import type { ServiceValidationErrors } from "./validation"

export function ServiceReplicationSection({ service, errors, onUpdate }: { service: ServiceConfig; errors: ServiceValidationErrors; onUpdate: <K extends keyof ServiceConfig>(key: K, value: ServiceConfig[K]) => void }) {
  const rep = service.replication
  const [replicasText, setReplicasText] = useState(String(rep.replicas))
  const isMultiReplica = rep.enabled && rep.replicas > 1
  const hasRwVolumes = service.volumes.some(v => v.permission === "rw" && v.source.trim() && v.target.trim())

  useEffect(() => {
    setReplicasText(String(rep.replicas))
  }, [rep.replicas])

  function updateReplication<K extends keyof ServiceConfig["replication"]>(key: K, value: ServiceConfig["replication"][K]) {
    onUpdate("replication", { ...rep, [key]: value })
  }

  function toggleReplication(enabled: boolean) {
    if (enabled && rep.replicas > 1 && service.containerName.trim()) {
      onUpdate("containerName", "")
    }
    updateReplication("enabled", enabled)
  }

  function handleReplicasChange(raw: string) {
    setReplicasText(raw)
    if (!raw.trim()) return
    const parsed = Number.parseInt(raw, 10)
    if (Number.isNaN(parsed)) return
    const clamped = Math.max(1, Math.min(100, parsed))
    if (clamped > 1 && service.containerName.trim()) {
      onUpdate("containerName", "")
    }
    updateReplication("replicas", clamped)
  }

  function handleReplicasBlur() {
    const parsed = Number.parseInt(replicasText, 10)
    const clamped = Number.isNaN(parsed) ? 1 : Math.max(1, Math.min(100, parsed))
    setReplicasText(String(clamped))
    if (clamped !== rep.replicas) {
      if (clamped > 1 && service.containerName.trim()) onUpdate("containerName", "")
      updateReplication("replicas", clamped)
    }
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground">
          <Copy className="size-3.5 text-primary" />
          <span>Service Replication</span>
          {rep.enabled && <Badge tone="green">{rep.replicas} {rep.replicas === 1 ? "replica" : "replicas"}</Badge>}
        </div>
        <Label className="flex items-center gap-2 text-xs">
          <Checkbox checked={rep.enabled} onCheckedChange={v => toggleReplication(Boolean(v))} />
          Enable replication
        </Label>
      </div>

      {!rep.enabled ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed bg-muted/20 p-4">
          <div className="flex items-center gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-md border border-primary/30 bg-primary/10 text-primary">
              <Copy className="size-4" />
            </div>
            <div className="space-y-0.5">
              <div className="text-xs font-medium text-foreground">Single container mode</div>
              <p className="text-xs text-muted-foreground">Enable replication to run multiple instances of this service on the host behind Traefik load balancing.</p>
            </div>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={() => toggleReplication(true)}>
            Configure replicas
          </Button>
        </div>
      ) : (
        <div className="grid gap-5">
          <Field required label="Replica count" hint="Number of container instances to run (1–100)." error={errors["replication.replicas"]}>
            <Input type="number" min={1} max={100} className="max-w-xs font-mono text-xs" value={replicasText} onChange={e => handleReplicasChange(e.target.value)} onBlur={handleReplicasBlur} />
          </Field>

          <Separator />

          <div className="grid gap-3">
            <div className="space-y-0.5">
              <span className="text-xs font-medium text-foreground">Resource reservations (per replica)</span>
              <p className="text-xs text-muted-foreground">Soft guarantees reserved for each replica. Hard limits are configured under the Advanced tab.</p>
            </div>
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field label="CPU reservation" hint="e.g. 0.25 or 0.5" error={errors["replication.reservations.cpus"]}>
                <Input type="number" min={0.01} step="any" className="font-mono text-xs" placeholder="0.25" value={rep.reservations.cpus} onChange={e => updateReplication("reservations", { ...rep.reservations, cpus: e.target.value })} />
              </Field>
              <Field label="Memory reservation (GB)" hint="In GB (e.g. 0.25 or 0.5)" error={errors["replication.reservations.memory"]}>
                <Input type="number" min={0.01} step="any" className="font-mono text-xs" placeholder="0.25" value={rep.reservations.memory} onChange={e => updateReplication("reservations", { ...rep.reservations, memory: e.target.value })} />
              </Field>
            </div>
          </div>

          {isMultiReplica && (
            <div className="grid gap-2 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
                <span>
                  <strong className="text-foreground">container_name is automatically omitted</strong> when replicas &gt; 1. Docker Compose names each instance automatically and Traefik load-balances by service identifier.
                </span>
              </div>
              {service.ports.length > 0 && (
                <div className="flex items-start gap-2 text-destructive">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                  <span>Fixed host port bindings under Networking &amp; Storage cannot be used with multiple replicas. Remove them and use Traefik instead.</span>
                </div>
              )}
              {!service.healthcheck.enabled && (
                <div className="flex items-start gap-2 text-amber-500">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                  <span>Healthcheck is disabled. Enable a healthcheck under Advanced so unhealthy replicas are excluded from routing.</span>
                </div>
              )}
              {hasRwVolumes && (
                <div className="flex items-start gap-2 text-amber-500">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                  <span>Read-write volumes are attached. Ensure your application safely handles concurrent writes across {rep.replicas} replicas.</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
