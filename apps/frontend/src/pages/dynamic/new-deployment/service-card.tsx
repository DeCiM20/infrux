import { Box, Copy, FileText, Globe, Network, SlidersHorizontal, Trash2 } from "lucide-react"
import { useState } from "react"
import { Button } from "~/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { ServiceAdvancedSection } from "./service-advanced-section"
import { ServiceBasicSection } from "./service-basic-section"
import { ServiceEnvSection } from "./service-env-section"
import { ServiceNetworkingSection } from "./service-networking-section"
import { ServiceReplicationSection } from "./service-replication-section"
import { ServiceTraefikSection } from "./service-traefik-section"
import type { NetworkConfig, ServiceConfig } from "./types"
import type { ServiceValidationErrors } from "./validation"

type ServiceTab = "basic" | "env" | "traefik" | "networking" | "replication" | "advanced"

function getTabErrorCounts(errors: ServiceValidationErrors): Record<ServiceTab, number> {
  const counts: Record<ServiceTab, number> = { basic: 0, env: 0, traefik: 0, networking: 0, replication: 0, advanced: 0 }
  for (const key of Object.keys(errors)) {
    if (key === "identifier" || key === "containerName" || key === "buildContext" || key === "dockerfile" || key === "imagePath" || key === "tag") counts.basic++
    else if (key === "envFile" || key.startsWith("env.")) counts.env++
    else if (key.startsWith("traefik.")) counts.traefik++
    else if (key === "networks" || key === "ports" || key.startsWith("port.") || key.startsWith("volume.") || key.startsWith("label.")) counts.networking++
    else if (key.startsWith("replication.")) counts.replication++
    else if (key.startsWith("healthcheck.") || key.startsWith("resources.")) counts.advanced++
  }
  return counts
}

function TabErrorBadge({ count }: { count: number }) {
  if (count === 0) return null
  return <span className="ml-1 inline-flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground">{count}</span>
}

export function ServiceCard({ service, index, canRemove, otherServices, availableNetworks, configuredRegistries, errors = {}, onChange, onRemove }: { service: ServiceConfig; index: number; canRemove: boolean; otherServices: { id: string; identifier: string }[]; availableNetworks: NetworkConfig[]; configuredRegistries: string[]; errors?: ServiceValidationErrors; onChange: (next: ServiceConfig) => void; onRemove: () => void }) {
  const [activeTab, setActiveTab] = useState<ServiceTab>("basic")

  const errorCount = Object.keys(errors).length
  const tabErrors = getTabErrorCounts(errors)
  const networkNames = availableNetworks.map(n => n.name.trim()).filter(Boolean)

  function update<K extends keyof ServiceConfig>(key: K, value: ServiceConfig[K]) {
    onChange({ ...service, [key]: value })
  }

  return (
    <Card className={errorCount > 0 ? "border-destructive/60" : undefined}>
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2 text-sm">
          <span className="inline-flex size-5 items-center justify-center rounded bg-muted font-mono text-[11px] text-muted-foreground">{index + 1}</span>
          <span className="font-mono">{service.identifier || `service-${index + 1}`}</span>
          {service.replication.enabled && service.replication.replicas > 1 && <span className="rounded-md border bg-muted/50 px-1.5 py-0.5 font-mono text-[11px] font-normal text-muted-foreground">×{service.replication.replicas}</span>}
          {service.traefik.enabled && service.traefik.domain && <span className="rounded-md border bg-muted/50 px-2 py-0.5 font-mono text-[11px] font-normal text-muted-foreground">{service.traefik.domain}</span>}
          {errorCount > 0 && (
            <span className="rounded-md border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
              {errorCount} {errorCount === 1 ? "issue" : "issues"}
            </span>
          )}
        </CardTitle>
        <CardDescription>Configure image, environment, Traefik HTTPS routing, networking, and runtime limits.</CardDescription>
        {canRemove && (
          <CardAction>
            <Button type="button" variant="ghost" size="icon-sm" onClick={onRemove} aria-label="Remove service" className="text-muted-foreground hover:text-destructive">
              <Trash2 className="size-4" />
            </Button>
          </CardAction>
        )}
      </CardHeader>

      <CardContent>
        <Tabs value={activeTab} onValueChange={v => setActiveTab(v as ServiceTab)} className="w-full gap-5">
          <TabsList className="h-auto w-full flex-wrap justify-start gap-1 p-1">
            <TabsTrigger value="basic" className="gap-1.5 text-xs">
              <Box className="size-3.5" />
              Basic
              <TabErrorBadge count={tabErrors.basic} />
            </TabsTrigger>
            <TabsTrigger value="env" className="gap-1.5 text-xs">
              <FileText className="size-3.5" />
              Environment
              <TabErrorBadge count={tabErrors.env} />
            </TabsTrigger>
            <TabsTrigger value="traefik" className="gap-1.5 text-xs">
              <Globe className="size-3.5" />
              Traefik
              <TabErrorBadge count={tabErrors.traefik} />
            </TabsTrigger>
            <TabsTrigger value="networking" className="gap-1.5 text-xs">
              <Network className="size-3.5" />
              Networking &amp; Storage
              <TabErrorBadge count={tabErrors.networking} />
            </TabsTrigger>
            <TabsTrigger value="replication" className="gap-1.5 text-xs">
              <Copy className="size-3.5" />
              Replication
              <TabErrorBadge count={tabErrors.replication} />
            </TabsTrigger>
            <TabsTrigger value="advanced" className="gap-1.5 text-xs">
              <SlidersHorizontal className="size-3.5" />
              Advanced
              <TabErrorBadge count={tabErrors.advanced} />
            </TabsTrigger>
          </TabsList>

          <TabsContent value="basic">
            <ServiceBasicSection service={service} configuredRegistries={configuredRegistries} errors={errors} onUpdate={update} />
          </TabsContent>

          <TabsContent value="env">
            <ServiceEnvSection service={service} errors={errors} onUpdate={update} />
          </TabsContent>

          <TabsContent value="traefik">
            <ServiceTraefikSection service={service} networkNames={networkNames} errors={errors} onUpdate={update} />
          </TabsContent>

          <TabsContent value="networking">
            <ServiceNetworkingSection service={service} otherServices={otherServices} networkNames={networkNames} errors={errors} onUpdate={update} />
          </TabsContent>

          <TabsContent value="replication">
            <ServiceReplicationSection service={service} errors={errors} onUpdate={update} />
          </TabsContent>

          <TabsContent value="advanced">
            <ServiceAdvancedSection service={service} errors={errors} onUpdate={update} />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
