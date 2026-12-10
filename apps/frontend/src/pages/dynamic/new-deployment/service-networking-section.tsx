import { GitBranch, HardDrive, Network, Plug, Plus, Tag, Trash2 } from "lucide-react"
import { Select } from "~/components/extra/select"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Separator } from "~/components/ui/separator"
import { createKeyValuePair, createPortMapping, createVolumeMount, type DependencyCondition, type PortProtocol, type ServiceConfig, type VolumePermission } from "./types"
import type { ServiceValidationErrors } from "./validation"

const PERMISSION_OPTIONS: { value: VolumePermission; label: string }[] = [{ value: "rw", label: "rw (Read / Write)" }, { value: "ro", label: "ro (Read-only)" }]

const PROTOCOL_OPTIONS: { value: PortProtocol; label: string }[] = [{ value: "tcp", label: "TCP" }, { value: "udp", label: "UDP" }]

const DEPENDENCY_CONDITION_OPTIONS: { value: DependencyCondition; label: string }[] = [{ value: "service_started", label: "service_started" }, { value: "service_healthy", label: "service_healthy" }]

export function ServiceNetworkingSection({ service, otherServices, networkNames, errors, onUpdate }: { service: ServiceConfig; otherServices: { id: string; identifier: string }[]; networkNames: string[]; errors: ServiceValidationErrors; onUpdate: <K extends keyof ServiceConfig>(key: K, value: ServiceConfig[K]) => void }) {
  function toggleNetwork(name: string, checked: boolean) {
    const next = checked ? [...new Set([...service.networks, name])] : service.networks.filter(n => n !== name)
    onUpdate("networks", next)
  }

  function toggleDependency(targetId: string, checked: boolean) {
    const next = checked ? [...service.dependsOn, { serviceId: targetId, condition: "service_started" as DependencyCondition }] : service.dependsOn.filter(d => d.serviceId !== targetId)
    onUpdate("dependsOn", next)
  }

  return (
    <div className="grid gap-5">
      <div className="grid gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
			<div className="flex items-center justify-center size-8 bg-secondary rounded-sm ">
            	<Plug className="size-3.5 text-muted-foreground" />
			</div>
            Published ports
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => onUpdate("ports", [...service.ports, createPortMapping()])}>
            <Plus className="size-3.5" />
            Add port
          </Button>
        </div>

        {service.ports.length === 0 ? (
          <p className="text-xs text-muted-foreground">No host ports published. Services behind Traefik do not need published ports.</p>
        ) : (
          <div className="grid gap-2">
            {service.ports.map(p => {
              const err = errors[`port.${p.id}`]
              return (
                <div key={p.id} className="grid gap-1">
                  <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_100px_auto_36px]">
                    <Input type="number" min={1} max={65535} aria-invalid={Boolean(err)} className="font-mono text-xs" placeholder="Host port (5432)" value={p.hostPort} onChange={e => onUpdate("ports", service.ports.map(item => (item.id === p.id ? { ...item, hostPort: e.target.value } : item))) } />
                    <Input type="number" min={1} max={65535} aria-invalid={Boolean(err)} className="font-mono text-xs" placeholder="Container port (5432)" value={p.containerPort} onChange={e => onUpdate("ports", service.ports.map(item => (item.id === p.id ? { ...item, containerPort: e.target.value } : item))) } />
                    <Select label="Protocol" value={p.protocol} onChange={val => onUpdate("ports", service.ports.map(item => (item.id === p.id ? { ...item, protocol: val as PortProtocol } : item)))} options={PROTOCOL_OPTIONS} />
                    <Label className="flex items-center gap-2 px-1 font-mono text-xs whitespace-nowrap">
                      <Checkbox checked={p.localhostOnly} onCheckedChange={v => onUpdate("ports", service.ports.map(item => (item.id === p.id ? { ...item, localhostOnly: Boolean(v) } : item))) } />
                      127.0.0.1
                    </Label>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove port" onClick={() => onUpdate("ports", service.ports.filter(item => item.id !== p.id))} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                  {err && <p className="text-xs text-destructive">{err}</p>}
                </div>
              )
            })}
          </div>
        )}
        {errors.ports && <p className="text-xs text-destructive">{errors.ports}</p>}
      </div>

      <Separator />

      <div className="grid gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground">
			<div className="flex items-center justify-center size-8 bg-secondary rounded-sm ">
				<Network className="size-3.5 text-muted-foreground" />
			</div>
          Networks{service.traefik.enabled && <span className="text-destructive">*</span>}
        </div>
        {networkNames.length === 0 ? (
          <p className="text-xs text-muted-foreground">Add at least one network in the Networks card above.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            {networkNames.map(netName => (
              <Label key={netName} className="inline-flex items-center gap-2 font-mono text-xs leading-none">
                <Checkbox checked={service.networks.includes(netName)} onCheckedChange={v => toggleNetwork(netName, Boolean(v))} />
                <span className="leading-none">{netName}</span>
                {service.traefik.enabled && service.traefik.network === netName && <span className="inline-flex items-center rounded bg-primary/15 px-1.5 py-0.5 font-sans text-[10px] leading-none font-medium text-primary">Traefik</span>}
              </Label>
            ))}
          </div>
        )}
        {errors.networks && <p className="text-xs text-destructive">{errors.networks}</p>}
      </div>

      {otherServices.length > 0 && (
        <>
          <Separator />
          <div className="grid gap-3">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
				<div className="flex items-center justify-center size-8 bg-secondary rounded-sm ">
					<GitBranch className="size-3.5 text-muted-foreground" />
				</div>
				Dependencies (depends_on)
            </div>
            <div className="grid gap-2">
              {otherServices.map(other => {
                const dep = service.dependsOn.find(d => d.serviceId === other.id)
                return (
                  <div key={other.id} className="flex flex-wrap items-center gap-3">
                    <Label className="inline-flex min-w-36 items-center gap-2 font-mono text-xs">
                      <Checkbox checked={Boolean(dep)} onCheckedChange={v => toggleDependency(other.id, Boolean(v))} />
                      {other.identifier || "unnamed"}
                    </Label>
                    {dep && <Select className="w-44" label="Dependency condition" value={dep.condition} onChange={val => onUpdate("dependsOn", service.dependsOn.map(d => (d.serviceId === other.id ? { ...d, condition: val as DependencyCondition } : d)))} options={DEPENDENCY_CONDITION_OPTIONS} /> }
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}

      <Separator />

      <div className="grid gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
			<div className="flex items-center justify-center size-8 bg-secondary rounded-sm ">
            	<HardDrive className="size-3.5 text-muted-foreground" />
			</div>
            Volumes
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => onUpdate("volumes", [...service.volumes, createVolumeMount()])}>
            <Plus className="size-3.5" />
            Add volume
          </Button>
        </div>

        {service.volumes.length === 0 ? (
          <p className="text-xs text-muted-foreground">No volume mounts configured.</p>
        ) : (
          <div className="grid gap-2">
            {service.volumes.map(vol => {
              const err = errors[`volume.${vol.id}`]
              return (
                <div key={vol.id} className="grid gap-1">
                  <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_36px]">
                    <Input aria-invalid={Boolean(err)} className="font-mono text-xs" placeholder="Host path or volume name" value={vol.source} onChange={e => onUpdate("volumes", service.volumes.map(v => (v.id === vol.id ? { ...v, source: e.target.value } : v)))} />
                    <Input aria-invalid={Boolean(err)} className="font-mono text-xs" placeholder="Container path (/app/data)" value={vol.target} onChange={e => onUpdate("volumes", service.volumes.map(v => (v.id === vol.id ? { ...v, target: e.target.value } : v)))} />
                    <Select label="Volume permissions" value={vol.permission} onChange={val => onUpdate("volumes", service.volumes.map(v => (v.id === vol.id ? { ...v, permission: val as VolumePermission } : v)))} options={PERMISSION_OPTIONS} />
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove volume" onClick={() => onUpdate("volumes", service.volumes.filter(v => v.id !== vol.id))} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                  {err && <p className="text-xs text-destructive">{err}</p>}
                </div>
              )
            })}
          </div>
        )}
        {errors.ports && <p className="text-xs text-destructive">{errors.ports}</p>}
      </div>

      <Separator />

      <div className="grid gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
			<div className="flex items-center justify-center size-8 bg-secondary rounded-sm ">
            	<Tag className="size-3.5 text-muted-foreground" />
			</div>
            Custom labels
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => onUpdate("customLabels", [...service.customLabels, createKeyValuePair()])}>
            <Plus className="size-3.5" />
            Add label
          </Button>
        </div>

        {service.customLabels.length === 0 ? (
          <p className="text-xs text-muted-foreground">No custom labels. Traefik labels are generated automatically.</p>
        ) : (
          <div className="grid gap-2">
            {service.customLabels.map(lbl => {
              const err = errors[`label.${lbl.id}`]
              return (
                <div key={lbl.id} className="grid gap-1">
                  <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_36px]">
                    <Input aria-invalid={Boolean(err)} className="font-mono text-xs" placeholder="com.example.key" value={lbl.key} onChange={e => onUpdate("customLabels", service.customLabels.map(l => (l.id === lbl.id ? { ...l, key: e.target.value } : l)))} />
                    <Input aria-invalid={Boolean(err)} className="font-mono text-xs" placeholder="value" value={lbl.value} onChange={e => onUpdate("customLabels", service.customLabels.map(l => (l.id === lbl.id ? { ...l, value: e.target.value } : l)))} />
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove label" onClick={() => onUpdate("customLabels", service.customLabels.filter(l => l.id !== lbl.id))} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                  {err && <p className="text-xs text-destructive">{err}</p>}
                </div>
              )
            })}
          </div>
        )}
        {errors.ports && <p className="text-xs text-destructive">{errors.ports}</p>}
      </div>
    </div>
  )
}
