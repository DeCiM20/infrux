import { ArrowLeft, Plus, Rocket, Trash2 } from "lucide-react"
import type React from "react"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Field } from "~/components/extra/field"
import { PageHeading } from "~/components/extra/page-heading"
import { Button } from "~/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { useWorkspace } from "~/context/workspace"
import { ServiceCard } from "./service-card"
import { createNetwork, createService, type NetworkConfig, type ServiceConfig } from "./types"

export default function NewDeployment() {
  const navigate = useNavigate()
  const { active } = useWorkspace()

  const configuredRegistries = (active.registries ?? []).map(r => r.registryUrl)
  const defaultRegistry = configuredRegistries[0] ?? ""

  const [projectName, setProjectName] = useState("")
  const [networks, setNetworks] = useState<NetworkConfig[]>(() => [createNetwork("web", true), createNetwork("internal", true)])
  const [services, setServices] = useState<ServiceConfig[]>(() => [createService(defaultRegistry, 1)])

  function handleAddService() {
    setServices(prev => [...prev, createService(defaultRegistry, prev.length + 1)])
  }

  function handleUpdateService(id: string, next: ServiceConfig) {
    setServices(prev => prev.map(svc => (svc.id === id ? next : svc)))
  }

  function handleRemoveService(id: string) {
    setServices(prev => prev.filter(svc => svc.id !== id))
  }

  function handleAddNetwork() {
    setNetworks(prev => [...prev, createNetwork("", false)])
  }

  function handleUpdateNetwork(id: string, patch: Partial<NetworkConfig>) {
    setNetworks(prev => prev.map(net => (net.id === id ? { ...net, ...patch } : net)))
  }

  function handleRemoveNetwork(id: string) {
    setNetworks(prev => prev.filter(net => net.id !== id))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
  }

  return (
    <>
      <PageHeading title="New deployment" description="Define project networks and services to generate and deploy your Compose stack.">
        <Button type="button" variant="outline" onClick={() => navigate("/deployments")}>
          <ArrowLeft className="size-4" />
          Back to deployments
        </Button>
      </PageHeading>

      <form className="grid gap-6" onSubmit={handleSubmit}>
        <Card>
          <CardHeader className="border-b">
            <CardTitle className="text-base">Project &amp; Networks</CardTitle>
            <CardDescription>Project folder name on the server and top-level Docker Compose networks.</CardDescription>
            <CardAction>
              <Button type="button" variant="outline" size="sm" onClick={handleAddNetwork}>
                <Plus className="size-3.5" />
                Add network
              </Button>
            </CardAction>
          </CardHeader>

          <CardContent className="grid gap-5">
            <Field label="Project name" hint="Used as the project directory under your server's apps directory.">
              <Input required className="max-w-md font-mono text-xs" placeholder="my-app" value={projectName} onChange={e => setProjectName(e.target.value)} />
            </Field>

            <div className="grid gap-2.5">
              <div className="text-xs font-medium text-foreground">Compose networks</div>
              <div className="grid gap-2">
                {networks.map(net => (
                  <div key={net.id} className="flex flex-wrap items-center gap-3">
                    <Input required className="max-w-xs font-mono text-xs" placeholder="network-name" value={net.name} onChange={e => handleUpdateNetwork(net.id, { name: e.target.value })} />
                    <Label className="flex items-center gap-2 text-xs">
                      <Checkbox checked={net.external} onCheckedChange={v => handleUpdateNetwork(net.id, { external: Boolean(v) })} />
                      external: true
                    </Label>
                    <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove network" disabled={networks.length <= 1} onClick={() => handleRemoveNetwork(net.id)} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Services</h2>
              <p className="text-xs text-muted-foreground">Add one or more containers for this Compose stack.</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={handleAddService}>
              <Plus className="size-3.5" />
              Add service
            </Button>
          </div>

          <div className="grid gap-4">
            {services.map((service, index) => (
              <ServiceCard key={service.id} service={service} index={index} canRemove={services.length > 1} availableNetworks={networks} configuredRegistries={configuredRegistries} onChange={next => handleUpdateService(service.id, next)} onRemove={() => handleRemoveService(service.id)} />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t pt-4">
          <Button type="button" variant="outline" onClick={() => navigate("/deployments")}>
            Cancel
          </Button>
          <Button type="submit">
            <Rocket className="size-4" />
            Deploy stack
          </Button>
        </div>
      </form>
    </>
  )
}
