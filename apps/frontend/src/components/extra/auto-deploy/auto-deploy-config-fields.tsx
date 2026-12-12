import { Label } from "~/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select"
import { Switch } from "~/components/ui/switch"
import { describeCron } from "~/pages/dynamic/cron/schedule"
import { AUTO_DEPLOY_PRESETS, type AutoDeployConfig } from "./types"

interface AutoDeployConfigFieldsProps {
  value: AutoDeployConfig
  onChange: (next: AutoDeployConfig) => void
  disabled?: boolean
}

export function AutoDeployConfigFields({ value, onChange, disabled }: AutoDeployConfigFieldsProps) {
  const hasPresetMatch = AUTO_DEPLOY_PRESETS.some(p => p.value === value.schedule)

  return (
    <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-muted/20">
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <Label htmlFor="auto-deploy-frequency" className="text-sm font-medium">
            Check frequency
          </Label>
          <p className="text-xs text-muted-foreground">How often Servix checks the registry for a newer image.</p>
        </div>
        <Select value={value.schedule} onValueChange={schedule => onChange({ ...value, schedule })} disabled={disabled}>
          <SelectTrigger id="auto-deploy-frequency" className="w-full sm:w-52">
            <SelectValue placeholder="Select check frequency" />
          </SelectTrigger>
          <SelectContent>
            {!hasPresetMatch && <SelectItem value={value.schedule}>{describeCron(value.schedule)}</SelectItem>}
            {AUTO_DEPLOY_PRESETS.map(preset => (
              <SelectItem key={preset.value} value={preset.value}>
                {preset.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center justify-between gap-4 p-4">
        <div className="space-y-0.5">
          <Label htmlFor="auto-deploy-rollback" className="text-sm font-medium">
            Auto-rollback on startup failure
          </Label>
          <p className="text-xs text-muted-foreground">Restore the previous image automatically if the new container crashes within 10s of deploying.</p>
        </div>
        <Switch id="auto-deploy-rollback" checked={value.autoRollback} onCheckedChange={checked => onChange({ ...value, autoRollback: checked })} disabled={disabled} />
      </div>
    </div>
  )
}
