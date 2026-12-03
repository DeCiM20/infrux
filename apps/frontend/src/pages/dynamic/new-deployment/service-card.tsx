import { ChevronDown, ChevronUp, GitBranch, Globe, HardDrive, Network, Plug, Plus, SlidersHorizontal, Tag, Trash2 } from "lucide-react"
import { useEffect, useState } from "react"
import { Field } from "~/components/extra/field"
import { Select } from "~/components/extra/select"
import { Button } from "~/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Separator } from "~/components/ui/separator"
import { EnvEditor } from "./env-editor"
import { createKeyValuePair, createPortMapping, createVolumeMount, type DependencyCondition, type ImageSource, type NetworkConfig, type PortProtocol, type RestartPolicy, type ServiceConfig, type VolumePermission } from "./types"
import type { ServiceValidationErrors } from "./validation"

const RESTART_OPTIONS: { value: RestartPolicy; label: string }[] = [{ value: "unless-stopped", label: "unless-stopped" }, { value: "always", label: "always" }, { value: "on-failure", label: "on-failure" }, { value: "no", label: "no" }]

const SOURCE_OPTIONS: { value: ImageSource; label: string }[] = [{ value: "registry", label: "Pull image from registry" }, { value: "build", label: "Build from Dockerfile" }]

const PERMISSION_OPTIONS: { value: VolumePermission; label: string }[] = [{ value: "rw", label: "rw (Read / Write)" }, { value: "ro", label: "ro (Read-only)" }]

const PROTOCOL_OPTIONS: { value: PortProtocol; label: string }[] = [{ value: "tcp", label: "TCP" }, { value: "udp", label: "UDP" }]

const DEPENDENCY_CONDITION_OPTIONS: { value: DependencyCondition; label: string }[] = [{ value: "service_started", label: "service_started" }, { value: "service_healthy", label: "service_healthy" }]

export function ServiceCard({ service, index, canRemove, otherServices, availableNetworks, configuredRegistries, errors = {}, onChange, onRemove }: { service: ServiceConfig; index: number; canRemove: boolean; otherServices: { id: string; identifier: string }[]; availableNetworks: NetworkConfig[]; configuredRegistries: string[]; errors?: ServiceValidationErrors; onChange: (next: ServiceConfig) => void; onRemove: () => void }) {
  const [collapsed, setCollapsed] = useState(false)
  const [advancedOpen, setAdvancedOpen] = useState(false)

  const errorCount = Object.keys(errors).length

  useEffect(() => {
    if (errorCount > 0 && collapsed) setCollapsed(false)
    if (errors["healthcheck.test"] && !advancedOpen) setAdvancedOpen(true)
  }, [errorCount, collapsed, errors, advancedOpen])

  function update<K extends keyof ServiceConfig>(key: K, value: ServiceConfig[K]) {
    onChange({ ...service, [key]: value })
  }

  function updateTraefik<K extends keyof ServiceConfig["traefik"]>(key: K, value: ServiceConfig["traefik"][K]) {
    onChange({ ...service, traefik: { ...service.traefik, [key]: value } })
  }

  function updateHealthcheck<K extends keyof ServiceConfig["healthcheck"]>(key: K, value: ServiceConfig["healthcheck"][K]) {
    onChange({ ...service, healthcheck: { ...service.healthcheck, [key]: value } })
  }

  function updateResources<K extends keyof ServiceConfig["resources"]>(key: K, value: ServiceConfig["resources"][K]) {
    onChange({ ...service, resources: { ...service.resources, [key]: value } })
  }

  function toggleNetwork(name: string, checked: boolean) {
    const next = checked ? [...new Set([...service.networks, name])] : service.networks.filter(n => n !== name)
    update("networks", next)
  }

  function toggleDependency(targetId: string, checked: boolean) {
    const next = checked ? [...service.dependsOn, { serviceId: targetId, condition: "service_started" as DependencyCondition }] : service.dependsOn.filter(d => d.serviceId !== targetId)
    update("dependsOn", next)
  }

  const networkNames = availableNetworks.map(n => n.name.trim()).filter(Boolean)

  return (
    <Card className={errorCount > 0 ? "border-destructive/60" : undefined}>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2 text-sm">
          <span className="inline-flex size-5 items-center justify-center rounded bg-muted font-mono text-[11px] text-muted-foreground">{index + 1}</span>
          <span className="font-mono">{service.identifier || `service-${index + 1}`}</span>
          {service.traefik.enabled && service.traefik.domain && <span className="rounded-md border bg-muted/50 px-2 py-0.5 font-mono text-[11px] font-normal text-muted-foreground">{service.traefik.domain}</span>}
          {errorCount > 0 && (
            <span className="rounded-md border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
              {errorCount} {errorCount === 1 ? "issue" : "issues"}
            </span>
          )}
        </CardTitle>
        <CardDescription>Configure image, runtime, environment, volumes, networks, and Traefik routing.</CardDescription>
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
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <Field required label="Service identifier" hint="Compose service key (e.g. backend, frontend)." error={errors.identifier}>
              <Input className="font-mono text-xs" placeholder="backend" value={service.identifier} onChange={e => update("identifier", e.target.value)} />
            </Field>
            <Field label="Container name" hint="Optional; defaults to Compose's generated name if blank.">
              <Input className="font-mono text-xs" placeholder="servix-backend" value={service.containerName} onChange={e => update("containerName", e.target.value)} />
            </Field>
          </div>

          <Separator />

          <div className="grid gap-4">
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field required label="Image source">
                <Select label="Image source" value={service.source} onChange={val => update("source", val as ImageSource)} options={SOURCE_OPTIONS} />
              </Field>
              <Field required label="Restart policy">
                <Select label="Restart policy" value={service.restart} onChange={val => update("restart", val as RestartPolicy)} options={RESTART_OPTIONS} />
              </Field>
            </div>

            {service.source === "build" && (
              <div className="grid items-start gap-4 sm:grid-cols-2">
                <Field required label="Build context" error={errors.buildContext}>
                  <Input className="font-mono text-xs" placeholder="." value={service.buildContext} onChange={e => update("buildContext", e.target.value)} />
                </Field>
                <Field required label="Dockerfile path" error={errors.dockerfile}>
                  <Input className="font-mono text-xs" placeholder="apps/backend/Dockerfile" value={service.dockerfile} onChange={e => update("dockerfile", e.target.value)} />
                </Field>
              </div>
            )}

            <div className="grid items-start gap-4 sm:grid-cols-3">
              <Field label="Registry host" hint={configuredRegistries.length > 0 ? `Configured: ${configuredRegistries.join(", ")}` : "Optional base registry URL"}>
                <Input className="font-mono text-xs" placeholder="ghcr.io" value={service.registryUrl} onChange={e => update("registryUrl", e.target.value)} />
              </Field>
              <Field required label="Image path" error={errors.imagePath}>
                <Input className="font-mono text-xs" placeholder="org/app" value={service.imagePath} onChange={e => update("imagePath", e.target.value)} />
              </Field>
              <Field required label="Tag" error={errors.tag}>
                <Input className="font-mono text-xs" placeholder="latest" value={service.tag} onChange={e => update("tag", e.target.value)} />
              </Field>
            </div>

            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field required={service.envVars.length > 0} label="Env file" hint="File referenced in env_file (e.g. .env.production)." error={errors.envFile}>
                <Input className="font-mono text-xs" placeholder=".env.production" value={service.envFile} onChange={e => update("envFile", e.target.value)} />
              </Field>
            </div>
          </div>

          <Separator />

          <EnvEditor envFile={service.envFile} envVars={service.envVars} errors={errors} onChange={next => update("envVars", next)} />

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
                <div className="grid items-start gap-4 sm:grid-cols-3">
                  <Field required label="Domain" error={errors["traefik.domain"]}>
                    <Input className="font-mono text-xs" placeholder="api.example.com" value={service.traefik.domain} onChange={e => updateTraefik("domain", e.target.value)} />
                  </Field>
                  <Field required label="Container port" error={errors["traefik.port"]}>
                    <Input type="number" min={1} max={65535} className="font-mono text-xs" placeholder="3000" value={service.traefik.port} onChange={e => updateTraefik("port", e.target.value)} />
                  </Field>
                  <Field required label="Traefik network" error={errors["traefik.network"]}>
                    <Select label="Traefik network" value={service.traefik.network} onChange={val => updateTraefik("network", val)} options={networkNames} />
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
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <Plug className="size-3.5 text-muted-foreground" />
                Published ports
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => update("ports", [...service.ports, createPortMapping()])}>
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
                        <Input
                          type="number"
                          min={1}
                          max={65535}
                          aria-invalid={Boolean(err)}
                          className="font-mono text-xs"
                          placeholder="Host port (5432)"
                          value={p.hostPort}
                          onChange={e =>
                            update(
                              "ports",
                              service.ports.map(item => (item.id === p.id ? { ...item, hostPort: e.target.value } : item)),
                            )
                          }
                        />
                        <Input
                          type="number"
                          min={1}
                          max={65535}
                          aria-invalid={Boolean(err)}
                          className="font-mono text-xs"
                          placeholder="Container port (5432)"
                          value={p.containerPort}
                          onChange={e =>
                            update(
                              "ports",
                              service.ports.map(item => (item.id === p.id ? { ...item, containerPort: e.target.value } : item)),
                            )
                          }
                        />
                        <Select
                          label="Protocol"
                          value={p.protocol}
                          onChange={val =>
                            update(
                              "ports",
                              service.ports.map(item => (item.id === p.id ? { ...item, protocol: val as PortProtocol } : item)),
                            )
                          }
                          options={PROTOCOL_OPTIONS}
                        />
                        <Label className="flex items-center gap-2 px-1 font-mono text-xs whitespace-nowrap">
                          <Checkbox
                            checked={p.localhostOnly}
                            onCheckedChange={v =>
                              update(
                                "ports",
                                service.ports.map(item => (item.id === p.id ? { ...item, localhostOnly: Boolean(v) } : item)),
                              )
                            }
                          />
                          127.0.0.1
                        </Label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Remove port"
                          onClick={() =>
                            update(
                              "ports",
                              service.ports.filter(item => item.id !== p.id),
                            )
                          }
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                      {err && <p className="text-xs text-destructive">{err}</p>}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <Separator />

          <div className="grid gap-3">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <Network className="size-3.5 text-muted-foreground" />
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
                  <GitBranch className="size-3.5 text-muted-foreground" />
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
                        {dep && (
                          <Select
                            className="w-44"
                            label="Dependency condition"
                            value={dep.condition}
                            onChange={val =>
                              update(
                                "dependsOn",
                                service.dependsOn.map(d => (d.serviceId === other.id ? { ...d, condition: val as DependencyCondition } : d)),
                              )
                            }
                            options={DEPENDENCY_CONDITION_OPTIONS}
                          />
                        )}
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
                {service.volumes.map(vol => {
                  const err = errors[`volume.${vol.id}`]
                  return (
                    <div key={vol.id} className="grid gap-1">
                      <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_36px]">
                        <Input
                          aria-invalid={Boolean(err)}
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
                          aria-invalid={Boolean(err)}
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
                      {err && <p className="text-xs text-destructive">{err}</p>}
                    </div>
                  )
                })}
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
                {service.customLabels.map(lbl => {
                  const err = errors[`label.${lbl.id}`]
                  return (
                    <div key={lbl.id} className="grid gap-1">
                      <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_36px]">
                        <Input
                          aria-invalid={Boolean(err)}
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
                      {err && <p className="text-xs text-destructive">{err}</p>}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          <Separator />

          <div className="grid gap-4">
            <button type="button" onClick={() => setAdvancedOpen(prev => !prev)} className="flex items-center justify-between text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="size-3.5" />
                Advanced (healthcheck, resource limits, command, logging)
              </span>
              {advancedOpen ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </button>

            {advancedOpen && (
              <div className="grid gap-5 rounded-lg border bg-muted/20 p-4">
                <div className="grid items-start gap-4 sm:grid-cols-3">
                  <Field label="Command override" hint="Optional container command">
                    <Input className="font-mono text-xs" placeholder="node dist/worker.js" value={service.command} onChange={e => update("command", e.target.value)} />
                  </Field>
                  <Field label="CPU limit" hint="e.g. 0.5 or 1.0">
                    <Input className="font-mono text-xs" placeholder="0.5" value={service.resources.cpus} onChange={e => updateResources("cpus", e.target.value)} />
                  </Field>
                  <Field label="Memory limit" hint="e.g. 512m or 1g">
                    <Input className="font-mono text-xs" placeholder="512m" value={service.resources.memory} onChange={e => updateResources("memory", e.target.value)} />
                  </Field>
                </div>

                <Separator />

                <div className="grid gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-foreground">Healthcheck</span>
                    <Label className="flex items-center gap-2 text-xs">
                      <Checkbox checked={service.healthcheck.enabled} onCheckedChange={v => updateHealthcheck("enabled", Boolean(v))} />
                      Enable healthcheck
                    </Label>
                  </div>

                  {service.healthcheck.enabled && (
                    <div className="grid gap-3">
                      <Field required label="Test command" error={errors["healthcheck.test"]}>
                        <Input className="font-mono text-xs" placeholder="curl -f http://localhost:3000/health || exit 1" value={service.healthcheck.test} onChange={e => updateHealthcheck("test", e.target.value)} />
                      </Field>
                      <div className="grid gap-3 sm:grid-cols-4">
                        <Field label="Interval">
                          <Input className="font-mono text-xs" placeholder="30s" value={service.healthcheck.interval} onChange={e => updateHealthcheck("interval", e.target.value)} />
                        </Field>
                        <Field label="Timeout">
                          <Input className="font-mono text-xs" placeholder="10s" value={service.healthcheck.timeout} onChange={e => updateHealthcheck("timeout", e.target.value)} />
                        </Field>
                        <Field label="Retries">
                          <Input className="font-mono text-xs" placeholder="3" value={service.healthcheck.retries} onChange={e => updateHealthcheck("retries", e.target.value)} />
                        </Field>
                        <Field label="Start period">
                          <Input className="font-mono text-xs" placeholder="10s" value={service.healthcheck.startPeriod} onChange={e => updateHealthcheck("startPeriod", e.target.value)} />
                        </Field>
                      </div>
                    </div>
                  )}
                </div>

                <Separator />

                <Label className="flex items-center gap-2 text-xs">
                  <Checkbox checked={service.logRotation} onCheckedChange={v => update("logRotation", Boolean(v))} />
                  Enable JSON log rotation (max-size: 10m, max-file: 3)
                </Label>
              </div>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  )
}
