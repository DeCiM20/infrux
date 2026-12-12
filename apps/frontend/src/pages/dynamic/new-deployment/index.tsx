import { ArrowLeft, Eye, Plus, RefreshCw, Rocket, Trash2 } from "lucide-react"
import type React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { type AutoDeployConfig, DEFAULT_AUTO_DEPLOY_CONFIG } from "~/components/extra/auto-deploy"
import { CopyButton } from "~/components/extra/copy-button"
import { CountPill } from "~/components/extra/count-pill"
import { Field } from "~/components/extra/field"
import { Modal } from "~/components/extra/modal"
import { PageHeading } from "~/components/extra/page-heading"
import { Spinner } from "~/components/extra/spinner"
import { Button } from "~/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"
import { AutoDeploySection } from "./auto-deploy-section"
import { generateComposeYaml, generateEnvFileContent } from "./compose-preview"
import { ServiceCard } from "./service-card"
import { ServiceListPanel } from "./service-list-panel"
import { createNetwork, createService, type NetworkConfig, type ServiceConfig } from "./types"
import { validateDeployment } from "./validation"

export default function NewDeployment() {
  const navigate = useNavigate()
  const { active, cid } = useWorkspace()
  const utils = api.useUtils()

  const configuredRegistries = (active.registries ?? []).map(r => r.registryUrl)
  const defaultRegistry = configuredRegistries[0] ?? ""

  const { data: serverNetworks = [], isLoading: isLoadingNetworks, isFetching: isFetchingNetworks } = api.deployments.networks.useQuery({ cid }, { enabled: Boolean(cid), staleTime: 120_000, retry: false })
  const { data: cronStatus, isLoading: isLoadingCron, isFetching: isFetchingCron, refetch: refetchCron } = api.cron.status.useQuery({ cid }, { enabled: Boolean(cid), staleTime: 30_000, retry: false })
  const deployMutation = api.deployments.deploy.useMutation()

  const [projectName, setProjectName] = useState("")
  const [networks, setNetworks] = useState<NetworkConfig[]>([])
  const [services, setServices] = useState<ServiceConfig[]>(() => [createService(defaultRegistry, 1)])
  const [activeServiceId, setActiveServiceId] = useState<string>(() => services[0]?.id ?? "")
  const [autoDeploy, setAutoDeploy] = useState<AutoDeployConfig>(DEFAULT_AUTO_DEPLOY_CONFIG)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const cronInstalled = Boolean(cronStatus?.installed)
  const cronActive = Boolean(cronStatus?.serviceActive)
  const cronReady = cronInstalled && cronActive
  const hasRegistryService = services.some(s => s.source === "registry")

  const seededCidRef = useRef<string>("")

  useEffect(() => {
    if (!cid || isLoadingNetworks || seededCidRef.current === cid) return
    seededCidRef.current = cid

    const preferred = serverNetworks.filter(n => n.name !== "bridge").map(n => createNetwork(n.name, true))
    const firstNet = serverNetworks[0]?.name
    const initialNetworks = preferred.length > 0 ? preferred : firstNet ? [createNetwork(firstNet, true)] : [createNetwork("", false)]
    setNetworks(initialNetworks)
  }, [cid, isLoadingNetworks, serverNetworks])

  const validation = useMemo(() => validateDeployment(projectName, networks, services), [projectName, networks, services])
  const activeErrors = submitted ? validation : null

  function runValidation(): boolean {
    setSubmitted(true)
    if (validation.valid) return true
    toast.error(validation.firstError || `Please fix ${validation.errorCount} validation error(s) before continuing.`)
    return false
  }

  function handlePreview() {
    if (!runValidation()) return
    setPreviewOpen(true)
  }

  async function handleRefreshNetworks() {
    if (!cid) return
    try {
      const fresh = await utils.deployments.networks.fetch({ cid, force: true })
      utils.deployments.networks.setData({ cid }, fresh)
      toast.success("Server networks refreshed")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to fetch Docker networks")
    }
  }

  function toggleServerNetwork(name: string) {
    const exists = networks.some(n => n.name.trim() === name)
    if (exists) setNetworks(prev => prev.filter(n => n.name.trim() !== name))
    else setNetworks(prev => [...prev, createNetwork(name, true)])
  }

  function handleAddService() {
    const next = createService(defaultRegistry, services.length + 1)
    setServices(prev => [...prev, next])
    setActiveServiceId(next.id)
  }

  function handleUpdateService(id: string, next: ServiceConfig) {
    setServices(prev => prev.map(svc => (svc.id === id ? next : svc)))
  }

  function handleRemoveService(id: string) {
    const remaining = services.filter(svc => svc.id !== id)
    setServices(remaining)
    if (activeServiceId === id) setActiveServiceId(remaining[0]?.id ?? "")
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!runValidation() || !cid) return

    const shouldEnableAutoDeploy = autoDeploy.enabled && cronReady && hasRegistryService
    if (shouldEnableAutoDeploy) {
      const parts = autoDeploy.schedule.trim().split(/\s+/)
      const cronFieldRegex = /^[0-9*,/-]+$/
      if (parts.length !== 5 || !parts.every(p => cronFieldRegex.test(p))) {
        toast.error("Auto-deploy cron expression must have 5 valid fields (e.g. '*/15 * * * *').")
        return
      }
    }

    try {
      const res = await deployMutation.mutateAsync({ cid, projectName: projectName.trim(), networks, services, autoDeploy: shouldEnableAutoDeploy ? autoDeploy : undefined })
      await Promise.all([utils.deployments.list.invalidate({ cid }), utils.projects.list.invalidate(), utils.containers.list.invalidate(), utils.cron.list.invalidate({ cid })])
      toast.success(shouldEnableAutoDeploy ? `Deployed ${projectName.trim()} to ${res.projectDir} with Auto Deployment enabled` : `Deployed ${projectName.trim()} to ${res.projectDir}`)
      navigate("/projects")
    } catch (err) {
      await utils.deployments.list.invalidate({ cid })
      toast.error(err instanceof Error ? err.message : "Deployment failed")
    }
  }

  const composeYaml = previewOpen ? generateComposeYaml(networks, services) : ""
  const envServices = previewOpen ? services.filter(s => s.envVars.some(v => v.key.trim())) : []

  return (
    <>
      <PageHeading title="New deployment" description="Define project networks and services to generate and deploy your Compose stack.">
        <Button type="button" variant="outline" disabled={deployMutation.isPending} onClick={handlePreview}>
          <Eye className="size-4" />
          Preview YAML
        </Button>
        <Button type="button" variant="outline" disabled={deployMutation.isPending} onClick={() => navigate("/deployments")}>
          <ArrowLeft className="size-4" />
          Back to deployments
        </Button>
      </PageHeading>

      <form noValidate className="grid gap-6" onSubmit={handleSubmit}>
        <Card>
          <CardHeader className="border-b">
            <CardTitle className="text-base">Project &amp; Networks</CardTitle>
            <CardDescription>Project folder name on the server and top-level Docker Compose networks.</CardDescription>
            <CardAction className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" disabled={isFetchingNetworks} onClick={handleRefreshNetworks}>
                <RefreshCw className={`size-3.5 ${isFetchingNetworks ? "animate-spin" : ""}`} />
                Refresh
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={handleAddNetwork}>
                <Plus className="size-3.5" />
                Add network
              </Button>
            </CardAction>
          </CardHeader>

          <CardContent className="grid gap-5">
            <Field required label="Project name" hint="Used as the project directory under your server's apps directory." error={activeErrors?.projectName}>
              <Input className="max-w-md font-mono text-xs" placeholder="my-app" value={projectName} onChange={e => setProjectName(e.target.value)} />
            </Field>

            <div className="grid gap-2.5">
              <div className="text-xs font-medium text-foreground">Server Docker networks</div>
              {isLoadingNetworks ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Spinner size={14} />
                  Loading networks from server...
                </div>
              ) : serverNetworks.length === 0 ? (
                <p className="text-xs text-muted-foreground">No existing custom Docker networks found on this server.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {serverNetworks.map(sn => {
                    const selected = networks.some(n => n.name.trim() === sn.name)
                    return (
                      <button key={sn.id} type="button" onClick={() => toggleServerNetwork(sn.name)} className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs transition-colors ${selected ? "border-primary bg-primary/10 text-primary" : "border-border bg-muted/30 text-muted-foreground hover:text-foreground"}`}>
                        <span>{sn.name}</span>
                        <span className="font-sans text-[10px] opacity-75">({sn.driver})</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="grid gap-2.5">
              <div className="text-xs font-medium text-foreground">
                Compose networks<span className="ml-0.5 text-destructive">*</span>
              </div>
              <div className="grid gap-2">
                {networks.map(net => {
                  const netErr = activeErrors?.networks[net.id]
                  return (
                    <div key={net.id} className="grid gap-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <Input aria-invalid={Boolean(netErr)} className="max-w-xs font-mono text-xs" placeholder="network-name" value={net.name} onChange={e => handleUpdateNetwork(net.id, { name: e.target.value })} />
                        <Label className="flex items-center gap-2 text-xs">
                          <Checkbox checked={net.external} onCheckedChange={v => handleUpdateNetwork(net.id, { external: Boolean(v) })} />
                          external: true
                        </Label>
                        <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove network" disabled={networks.length <= 1} onClick={() => handleRemoveNetwork(net.id)} className="text-muted-foreground hover:text-destructive">
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                      {netErr && <p className="text-xs text-destructive">{netErr}</p>}
                    </div>
                  )
                })}
              </div>
              {activeErrors?.networksError && <p className="text-xs text-destructive">{activeErrors.networksError}</p>}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
          {(() => {
            const activeIndex = Math.max(0, services.findIndex(s => s.id === activeServiceId))
            const activeService = services[activeIndex] ?? services[0]
            if (!activeService) return null
            return <ServiceCard key={activeService.id} service={activeService} index={activeIndex} canRemove={services.length > 1} otherServices={services.filter(s => s.id !== activeService.id).map(s => ({ id: s.id, identifier: s.identifier }))} availableNetworks={networks} configuredRegistries={configuredRegistries} errors={activeErrors?.services[activeService.id]} onChange={next => handleUpdateService(activeService.id, next)} onRemove={() => handleRemoveService(activeService.id)} />
          })()}

          <ServiceListPanel services={services} activeServiceId={services.some(s => s.id === activeServiceId) ? activeServiceId : (services[0]?.id ?? "")} serviceErrors={activeErrors?.services} onSelect={setActiveServiceId} onAdd={handleAddService} onRemove={handleRemoveService} />
        </div>

        <AutoDeploySection value={autoDeploy} onChange={setAutoDeploy} hasRegistryService={hasRegistryService} cronInstalled={cronInstalled} cronActive={cronActive} isLoadingCron={isLoadingCron} isRefreshingCron={isFetchingCron} onRefreshCron={() => refetchCron()} disabled={deployMutation.isPending} />

        <div className="flex items-center justify-end gap-3 border-t pt-4">
          <Button type="button" variant="outline" disabled={deployMutation.isPending} onClick={() => navigate("/deployments")}>
            Cancel
          </Button>
          <Button type="button" variant="outline" disabled={deployMutation.isPending} onClick={handlePreview}>
            <Eye className="size-4" />
            Preview YAML
          </Button>
          <Button type="submit" disabled={deployMutation.isPending}>
            {deployMutation.isPending ? <Spinner size={14} /> : <Rocket className="size-4" />}
            {deployMutation.isPending ? "Deploying..." : "Deploy stack"}
          </Button>
        </div>
      </form>

      <Modal open={previewOpen} onOpenChange={setPreviewOpen} title="Compose configuration preview" description="Generated compose.yaml and environment files for this deployment.">
        <Tabs defaultValue="compose" className="w-full min-w-0">
          <TabsList className="w-full">
            <TabsTrigger value="compose">compose.yaml</TabsTrigger>
            {envServices.length > 0 && (
              <TabsTrigger value="env">
                Environment
                <CountPill value={envServices.length} />
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="compose" className="min-w-0 space-y-2 pt-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-mono">{projectName.trim() || "my-app"}/compose.yaml</span>
              <CopyButton value={composeYaml} label="Copy compose.yaml" />
            </div>
            <pre className="max-h-96 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed text-foreground">{composeYaml}</pre>
          </TabsContent>

          {envServices.length > 0 && (
            <TabsContent value="env" className="max-h-96 min-w-0 space-y-4 overflow-y-auto pt-2">
              {envServices.map(svc => {
                const envContent = generateEnvFileContent(svc)
                return (
                  <div key={svc.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="font-mono">
                        {svc.identifier || "app"} → {svc.envFile.trim() || ".env"}
                      </span>
                      <CopyButton value={envContent} label="Copy env" />
                    </div>
                    <pre className="max-h-48 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed text-foreground">{envContent}</pre>
                  </div>
                )
              })}
            </TabsContent>
          )}
        </Tabs>
      </Modal>
    </>
  )
}
