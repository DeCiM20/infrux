import { Field } from "~/components/extra/field"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Separator } from "~/components/ui/separator"
import type { ServiceConfig } from "./types"
import type { ServiceValidationErrors } from "./validation"

export function ServiceAdvancedSection({ service, errors, onUpdate }: { service: ServiceConfig; errors: ServiceValidationErrors; onUpdate: <K extends keyof ServiceConfig>(key: K, value: ServiceConfig[K]) => void }) {
  function updateHealthcheck<K extends keyof ServiceConfig["healthcheck"]>(key: K, value: ServiceConfig["healthcheck"][K]) {
    onUpdate("healthcheck", { ...service.healthcheck, [key]: value })
  }

  function updateResources<K extends keyof ServiceConfig["resources"]>(key: K, value: ServiceConfig["resources"][K]) {
    onUpdate("resources", { ...service.resources, [key]: value })
  }

  return (
    <div className="grid gap-5">
      <div className="grid items-start gap-4 sm:grid-cols-3">
        <Field label="Command override" hint="Optional container command">
          <Input className="font-mono text-xs" placeholder="node dist/worker.js" value={service.command} onChange={e => onUpdate("command", e.target.value)} />
        </Field>
        <Field label="CPU limit" hint="e.g. 0.5 or 1.0" error={errors["resources.cpus"]}>
          <Input type="number" min={0.01} step="any" className="font-mono text-xs" placeholder="0.5" value={service.resources.cpus} onChange={e => updateResources("cpus", e.target.value)} />
        </Field>
        <Field label="Memory limit (GB)" hint="In GB (e.g. 0.5 or 1)" error={errors["resources.memory"]}>
          <Input type="number" min={0.01} step="any" className="font-mono text-xs" placeholder="0.5" value={service.resources.memory} onChange={e => updateResources("memory", e.target.value)} />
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
        <Checkbox checked={service.logRotation} onCheckedChange={v => onUpdate("logRotation", Boolean(v))} />
        Enable JSON log rotation (max-size: 10m, max-file: 3)
      </Label>
    </div>
  )
}
