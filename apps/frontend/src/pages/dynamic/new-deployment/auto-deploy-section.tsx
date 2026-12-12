import { RefreshCw } from "lucide-react"
import { type AutoDeployConfig, AutoDeployConfigFields, AutoDeployCronGuard, AutoDeployInfo } from "~/components/extra/auto-deploy"
import { Badge } from "~/components/ui/badge"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { Label } from "~/components/ui/label"
import { Switch } from "~/components/ui/switch"

interface AutoDeploySectionProps {
  value: AutoDeployConfig
  onChange: (next: AutoDeployConfig) => void
  hasRegistryService: boolean
  cronInstalled: boolean
  cronActive: boolean
  isLoadingCron: boolean
  isRefreshingCron: boolean
  onRefreshCron: () => void
  disabled?: boolean
}

export function AutoDeploySection({ value, onChange, hasRegistryService, cronInstalled, cronActive, isLoadingCron, isRefreshingCron, onRefreshCron, disabled }: AutoDeploySectionProps) {
  const cronReady = cronInstalled && cronActive
  const toggleDisabled = disabled || isLoadingCron || !cronReady || !hasRegistryService

  return (
    <Card>
      <CardHeader className="border-b">
        <div className="flex items-center gap-2">
          <RefreshCw size={16} className="text-primary" />
          <CardTitle className="text-base">Auto Deployment</CardTitle>
          {value.enabled && cronReady && hasRegistryService && (
            <Badge variant="secondary" className="text-[11px]">
              Enabled
            </Badge>
          )}
        </div>
        <CardDescription>Automatically poll the container registry via cron and deploy when a newer image is available.</CardDescription>
        <CardAction>
          <div className="flex items-center gap-2.5">
            <Label htmlFor="new-deploy-auto-deploy" className="text-xs font-medium text-muted-foreground">
              {value.enabled && cronReady ? "Enabled" : "Disabled"}
            </Label>
            <Switch id="new-deploy-auto-deploy" checked={value.enabled && cronReady && hasRegistryService} disabled={toggleDisabled} onCheckedChange={checked => onChange({ ...value, enabled: checked })} />
          </div>
        </CardAction>
      </CardHeader>

      <CardContent className="grid gap-4">
        <AutoDeployCronGuard installed={cronInstalled} serviceActive={cronActive} isLoading={isLoadingCron} onRefresh={onRefreshCron} isRefreshing={isRefreshingCron} />

        {!hasRegistryService && <p className="rounded-md border border-border/70 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">Auto Deployment only applies to services pulled from a container registry. Add a registry-based service to enable it.</p>}

        {value.enabled && cronReady && hasRegistryService && <AutoDeployConfigFields value={value} onChange={onChange} disabled={disabled} />}

        <AutoDeployInfo />
      </CardContent>
    </Card>
  )
}
