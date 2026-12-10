import { Globe, Layers, Plus, Trash2 } from "lucide-react"
import { CountPill } from "~/components/extra/count-pill"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { cn } from "~/lib/utils"
import type { ServiceConfig } from "./types"
import type { ServiceValidationErrors } from "./validation"

function getServiceSubtitle(service: ServiceConfig): string {
  if (service.source === "build") return `build: ${service.dockerfile || "Dockerfile"}`
  const base = service.registryUrl.trim() ? `${service.registryUrl.trim()}/` : ""
  return `${base}${service.imagePath || "<image>"}:${service.tag || "latest"}`
}

export function ServiceListPanel({ services, activeServiceId, serviceErrors, onSelect, onAdd, onRemove }: { services: ServiceConfig[]; activeServiceId: string; serviceErrors?: Record<string, ServiceValidationErrors>; onSelect: (id: string) => void; onAdd: () => void; onRemove: (id: string) => void }) {
  return (
    <Card className="lg:sticky lg:top-6">
      <CardHeader className="border-b">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Layers className="size-4 text-primary" />
          Services
          <CountPill value={services.length} />
        </CardTitle>
        <CardDescription>Select a service to configure.</CardDescription>
      </CardHeader>

      <CardContent className="grid gap-2.5">
        {services.map((svc, index) => {
          const isSelected = svc.id === activeServiceId
          const errCount = Object.keys(serviceErrors?.[svc.id] ?? {}).length
          const subtitle = getServiceSubtitle(svc)

          return (
            <div key={svc.id} className="group relative">
              <button type="button" onClick={() => onSelect(svc.id)} className={cn("grid w-full gap-2 rounded-lg border p-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring", services.length > 1 && "pr-9", isSelected ? "border-primary bg-primary/5" : "border-border bg-muted/20 hover:bg-muted/40", errCount > 0 && !isSelected && "border-destructive/50")}>
                <div className="flex min-w-0 items-center gap-2">
                  <span className={cn("inline-flex size-5 shrink-0 items-center justify-center rounded font-mono text-[11px]", isSelected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{index + 1}</span>
                  <span className="truncate font-mono text-xs font-semibold text-foreground">{svc.identifier || `service-${index + 1}`}</span>
                </div>

                <div className="truncate font-mono text-[11px] text-muted-foreground" title={subtitle}>
                  {subtitle}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {svc.traefik.enabled && (
                    <Badge variant="outline" className="gap-1 font-mono text-[10px]">
                      <Globe className="size-2.5 text-primary" />
                      {svc.traefik.domain || "Traefik"}
                    </Badge>
                  )}
                  {svc.envVars.length > 0 && (
                    <Badge variant="secondary" className="text-[10px]">
                      {svc.envVars.length} env
                    </Badge>
                  )}
                  {svc.ports.length > 0 && (
                    <Badge variant="secondary" className="text-[10px]">
                      {svc.ports.length} {svc.ports.length === 1 ? "port" : "ports"}
                    </Badge>
                  )}
                  {errCount > 0 && (
                    <Badge variant="destructive" className="text-[10px]">
                      {errCount} {errCount === 1 ? "issue" : "issues"}
                    </Badge>
                  )}
                </div>
              </button>

              {services.length > 1 && (
                <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove ${svc.identifier || `service ${index + 1}`}`} className="absolute top-2.5 right-2.5 text-muted-foreground opacity-70 hover:text-destructive group-hover:opacity-100" onClick={() => onRemove(svc.id)}>
                  <Trash2 className="size-3.5" />
                </Button>
              )}
            </div>
          )
        })}

        <button type="button" onClick={onAdd} className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/10 p-3 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/60 hover:bg-primary/5 hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Plus className="size-3.5" />
          <span>Add new service</span>
        </button>
      </CardContent>
    </Card>
  )
}
