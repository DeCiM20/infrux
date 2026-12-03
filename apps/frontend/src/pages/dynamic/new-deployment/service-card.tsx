import { ChevronDown, ChevronUp, Globe, HardDrive, Network, Plus, Tag, Trash2 } from "lucide-react"
import { useState } from "react"
import { Field } from "~/components/extra/field"
import { Select } from "~/components/extra/select"
import { Button } from "~/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Separator } from "~/components/ui/separator"
import { createKeyValuePair, createVolumeMount, type ImageSource, type NetworkConfig, type RestartPolicy, type ServiceConfig, type VolumePermission } from "./types"

const RESTART_OPTIONS: { value: RestartPolicy; label: string }[] = [{ value: "unless-stopped", label: "unless-stopped" }, { value: "always", label: "always" }, { value: "on-failure", label: "on-failure" }, { value: "no", label: "no" }]

const SOURCE_OPTIONS: { value: ImageSource; label: string }[] = [{ value: "registry", label: "Pull image from registry" }, { value: "build", label: "Build from Dockerfile" }]

const PERMISSION_OPTIONS: { value: VolumePermission; label: string }[] = [{ value: "rw", label: "rw (Read / Write)" }, { value: "ro", label: "ro (Read-only)" }]

export function ServiceCard({ service, index, canRemove, availableNetworks, configuredRegistries, onChange, onRemove }: { service: ServiceConfig; index: number; canRemove: boolean; availableNetworks: NetworkConfig[]; configuredRegistries: string[]; onChange: (next: ServiceConfig) => void; onRemove: () => void }) {
  const [collapsed, setCollapsed] = useState(false)

  function update<K extends keyof ServiceConfig>(key: K, value: ServiceConfig[K]) {
    onChange({ ...service, [key]: value })
  }

  function updateTraefik<K extends keyof ServiceConfig["traefik"]>(key: K, value: ServiceConfig["traefik"][K]) {
    onChange({ ...service, traefik: { ...service.traefik, [key]: value } })
  }

  function toggleNetwork(name: string, checked: boolean) {
    const next = checked ? [...new Set([...service.networks, name])] : service.networks.filter(n => n !== name)
    update("networks", next)
  }

  const networkNames = availableNetworks.map(n => n.name.trim()).filter(Boolean)

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2 text-sm">
          <span className="inline-flex size-5 items-center justify-center rounded bg-muted font-mono text-[11px] text-muted-foreground">{index + 1}</span>
          <span className="font-mono">{service.identifier || `service-${index + 1}`}</span>
          {service.traefik.enabled && service.traefik.domain && <span className="rounded-md border bg-muted/50 px-2 py-0.5 font-mono text-[11px] font-normal text-muted-foreground">{service.traefik.domain}</span>}
        </CardTitle>
        <CardDescription>Configure image, runtime, volumes, networks, and Traefik routing for this service.</CardDescription>
        <CardAction className="flex items-center gap-1.5">
          <Button type="button" variant="ghost" size="icon-sm" onClick={() => setCollapsed(prev => !prev)} aria-label={collapsed ? "Expand service" : "Collapse service"}>
            {collapsed ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
          </Button>
          {canRemove && (
            <Button type="button" variant="ghost" size="icon-sm" onClick={onRemove} aria-label="Remove service" className="text-muted-foreground hover:text-destructive">
              <Trash2 className="size-4" />
            </Button>
          )}
        </CardAction>
      </CardHeader>

      {!collapsed && (
        <CardContent className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Service identifier" hint="Compose service key (e.g. backend, frontend).">
              <Input required className="font-mono text-xs" placeholder="backend" value={service.identifier} onChange={e => update("identifier", e.target.value)} />
            </Field>
            <Field label="Container name" hint="Used for container_name and Traefik router/service IDs.">
              <Input required className="font-mono text-xs" placeholder="servix-backend" value={service.containerName} onChange={e => update("containerName", e.target.value)} />
            </Field>
          </div>

          <Separator />

          <div className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Image source">
                <Select label="Image source" value={service.source} onChange={val => update("source", val as ImageSource)} options={SOURCE_OPTIONS} />
              </Field>
              <Field label="Restart policy">
                <Select label="Restart policy" value={service.restart} onChange={val => update("restart", val as RestartPolicy)} options={RESTART_OPTIONS} />
              </Field>
            </div>

            {service.source === "build" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Build context">
                  <Input className="font-mono text-xs" placeholder="." value={service.buildContext} onChange={e => update("buildContext", e.target.value)} />
                </Field>
                <Field label="Dockerfile path">
                  <Input className="font-mono text-xs" placeholder="apps/backend/Dockerfile" value={service.dockerfile} onChange={e => update("dockerfile", e.target.value)} />
                </Field>
              </div>
            )}

            <div className="grid items-start gap-4 sm:grid-cols-3">
              <Field label="Registry host" hint={configuredRegistries.length > 0 ? `Configured: ${configuredRegistries.join(", ")}` : "Optional base registry URL"}>
                <Input className="font-mono text-xs" placeholder="ghcr.io" value={service.registryUrl} onChange={e => update("registryUrl", e.target.value)} />
              </Field>
              <Field label="Image path">
                <Input required className="font-mono text-xs" placeholder="org/app" value={service.imagePath} onChange={e => update("imagePath", e.target.value)} />
              </Field>
              <Field label="Tag">
                <Input required className="font-mono text-xs" placeholder="latest" value={service.tag} onChange={e => update("tag", e.target.value)} />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Env file" hint="File referenced in env_file (e.g. .env.production).">
                <Input className="font-mono text-xs" placeholder=".env.production" value={service.envFile} onChange={e => update("envFile", e.target.value)} />
              </Field>
            </div>
          </div>

          <Separator />

          <div className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <Globe className="size-3.5 text-primary" />
                Traefik HTTPS Routing
              </div>
              <Label className="flex items-center gap-2 text-xs">
                <Checkbox checked={service.traefik.enabled} onCheckedChange={v => updateTraefik("enabled", Boolean(v))} />
                Expose via Traefik
              </Label>
            </div>

            {service.traefik.enabled && (
              <div className="grid gap-4 rounded-lg border bg-muted/20 p-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Domain">
                    <Input required className="font-mono text-xs" placeholder="api.example.com" value={service.traefik.domain} onChange={e => updateTraefik("domain", e.target.value)} />
                  </Field>
                  <Field label="Container port">
                    <Input required type="number" min={1} max={65535} className="font-mono text-xs" placeholder="3000" value={service.traefik.port} onChange={e => updateTraefik("port", e.target.value)} />
                  </Field>
                  <Field label="Traefik network">
                    <Select label="Traefik network" value={service.traefik.network} onChange={val => updateTraefik("network", val)} options={networkNames.length > 0 ? networkNames : ["web"]} />
                  </Field>
                </div>

                <div className="flex flex-wrap items-center gap-6">
                  <Label className="flex items-center gap-2 text-xs">
                    <Checkbox checked={service.traefik.redirectHttp} onCheckedChange={v => updateTraefik("redirectHttp", Boolean(v))} />
                    Redirect HTTP (80) to HTTPS (443)
                  </Label>
                  <Label className="flex items-center gap-2 text-xs">
                    <Checkbox checked={service.traefik.hsts} onCheckedChange={v => updateTraefik("hsts", Boolean(v))} />
                    Enable HSTS headers
                  </Label>
                </div>
              </div>
            )}
          </div>

          <Separator />

          <div className="grid gap-3">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <Network className="size-3.5 text-muted-foreground" />
              Networks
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
          </div>

          <Separator />

          <div className="grid gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <HardDrive className="size-3.5 text-muted-foreground" />
                Volumes
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => update("volumes", [...service.volumes, createVolumeMount()])}>
                <Plus className="size-3.5" />
                Add volume
              </Button>
            </div>

            {service.volumes.length === 0 ? (
              <p className="text-xs text-muted-foreground">No volume mounts configured.</p>
            ) : (
              <div className="grid gap-2">
                {service.volumes.map(vol => (
                  <div key={vol.id} className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_36px]">
                    <Input
                      className="font-mono text-xs"
                      placeholder="Host path or volume name"
                      value={vol.source}
                      onChange={e =>
                        update(
                          "volumes",
                          service.volumes.map(v => (v.id === vol.id ? { ...v, source: e.target.value } : v)),
                        )
                      }
                    />
                    <Input
                      className="font-mono text-xs"
                      placeholder="Container path (/app/data)"
                      value={vol.target}
                      onChange={e =>
                        update(
                          "volumes",
                          service.volumes.map(v => (v.id === vol.id ? { ...v, target: e.target.value } : v)),
                        )
                      }
                    />
                    <Select
                      label="Volume permissions"
                      value={vol.permission}
                      onChange={val =>
                        update(
                          "volumes",
                          service.volumes.map(v => (v.id === vol.id ? { ...v, permission: val as VolumePermission } : v)),
                        )
                      }
                      options={PERMISSION_OPTIONS}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove volume"
                      onClick={() =>
                        update(
                          "volumes",
                          service.volumes.filter(v => v.id !== vol.id),
                        )
                      }
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Separator />

          <div className="grid gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <Tag className="size-3.5 text-muted-foreground" />
                Custom labels
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => update("customLabels", [...service.customLabels, createKeyValuePair()])}>
                <Plus className="size-3.5" />
                Add label
              </Button>
            </div>

            {service.customLabels.length === 0 ? (
              <p className="text-xs text-muted-foreground">No custom labels. Traefik labels above are generated automatically.</p>
            ) : (
              <div className="grid gap-2">
                {service.customLabels.map(lbl => (
                  <div key={lbl.id} className="grid items-center gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <Input
                      className="font-mono text-xs"
                      placeholder="com.example.key"
                      value={lbl.key}
                      onChange={e =>
                        update(
                          "customLabels",
                          service.customLabels.map(l => (l.id === lbl.id ? { ...l, key: e.target.value } : l)),
                        )
                      }
                    />
                    <Input
                      className="font-mono text-xs"
                      placeholder="value"
                      value={lbl.value}
                      onChange={e =>
                        update(
                          "customLabels",
                          service.customLabels.map(l => (l.id === lbl.id ? { ...l, value: e.target.value } : l)),
                        )
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Remove label"
                      onClick={() =>
                        update(
                          "customLabels",
                          service.customLabels.filter(l => l.id !== lbl.id),
                        )
                      }
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  )
}
