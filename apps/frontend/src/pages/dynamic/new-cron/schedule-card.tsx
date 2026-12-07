import { Field } from "~/components/extra/field"
import { Select } from "~/components/extra/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { buildPresetCron, describeCron, detectPreset, parseScheduleParts, SCHEDULE_PRESETS, type SchedulePreset, WEEKDAYS } from "../cron/schedule"
import type { CronFormErrors, CronFormState } from "./types"

interface ScheduleCardProps {
  state: CronFormState
  errors: CronFormErrors
  commandPreview: string
  onChange: <K extends keyof CronFormState>(key: K, value: CronFormState[K]) => void
}

export function ScheduleCard({ state, errors, commandPreview, onChange }: ScheduleCardProps) {
  const parts = parseScheduleParts(state.schedule)

  // Sync the cron expression input when the user picks a schedule preset
  function handlePresetChange(next: string) {
    const p = next as SchedulePreset
    onChange("preset", p)
    const found = SCHEDULE_PRESETS.find(item => item.value === p)
    if (found && p !== "custom") onChange("schedule", found.defaultExpr)
  }

  // Update the underlying 5-field cron expression when a human-readable control changes
  function updatePart(patch: Partial<typeof parts>) {
    onChange("schedule", buildPresetCron(state.preset, { ...parts, ...patch }))
  }

  const options = [{ id: "cron-enabled", key: "enabled" as const, label: "Enabled", checked: state.enabled }, { id: "cron-logs", key: "saveLogs" as const, label: "Save output logs", checked: state.saveLogs }, { id: "cron-flock", key: "preventOverlap" as const, label: "Prevent overlap (flock)", checked: state.preventOverlap }]

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="text-base">Schedule &amp; Execution Options</CardTitle>
        <CardDescription>Pick how often this job runs in plain English, or switch to Custom cron.</CardDescription>
      </CardHeader>

      <CardContent className="grid gap-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Frequency">
            <Select value={state.preset} onChange={handlePresetChange} options={SCHEDULE_PRESETS.map(p => ({ value: p.value, label: p.label }))} className="w-full" />
          </Field>

          {state.preset === "every-5m" && (
            <Field label="Interval">
              <Select
                value={parts.intervalMins}
                onChange={intervalMins => updatePart({ intervalMins })}
                options={[
                  { value: "1", label: "Every 1 minute" },
                  { value: "5", label: "Every 5 minutes" },
                  { value: "10", label: "Every 10 minutes" },
                  { value: "15", label: "Every 15 minutes" },
                  { value: "30", label: "Every 30 minutes" },
                ]}
                className="w-full"
              />
            </Field>
          )}

          {state.preset === "hourly" && (
            <Field label="At minute">
              <Select
                value={String(Number(parts.minute))}
                onChange={minute => updatePart({ minute })}
                options={[
                  { value: "0", label: ":00 (top of the hour)" },
                  { value: "15", label: ":15" },
                  { value: "30", label: ":30" },
                  { value: "45", label: ":45" },
                ]}
                className="w-full"
              />
            </Field>
          )}

          {state.preset === "weekly" && (
            <Field label="Day of week">
              <Select value={parts.weekday} onChange={weekday => updatePart({ weekday })} options={WEEKDAYS.map((label, idx) => ({ value: String(idx), label }))} className="w-full" />
            </Field>
          )}

          {state.preset === "monthly" && (
            <Field label="Day of month">
              <Select value={parts.dayOfMonth} onChange={dayOfMonth => updatePart({ dayOfMonth })} options={Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: `Day ${i + 1}` }))} className="w-full" />
            </Field>
          )}

          {(state.preset === "daily" || state.preset === "weekly" || state.preset === "monthly") && (
            <Field label="Time (UTC)" error={errors.schedule}>
              <Input type="time" value={parts.time} onChange={e => updatePart({ time: e.target.value })} className="font-mono text-xs" />
            </Field>
          )}

          {state.preset === "custom" && (
            <Field label="Cron expression" required error={errors.schedule}>
              <Input
                value={state.schedule}
                onChange={e => {
                  onChange("schedule", e.target.value)
                  onChange("preset", detectPreset(e.target.value))
                }}
                placeholder="0 2 * * *"
                className="font-mono text-xs"
              />
            </Field>
          )}
        </div>

        <div className="bg-muted/20 space-y-2 rounded-lg border p-3.5">
          <p className="text-muted-foreground text-xs">
            Schedule: <span className="text-foreground font-medium">{describeCron(state.schedule)}</span>
          </p>
          <code className="bg-background/60 block overflow-x-auto rounded border px-2.5 py-2 font-mono text-[11px] text-[#cbeea6]">
            {state.schedule.trim() || "* * * * *"} {commandPreview}
          </code>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          {options.map(opt => (
            <label key={opt.id} htmlFor={opt.id} className="flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2.5 text-xs">
              <Checkbox id={opt.id} checked={opt.checked} onCheckedChange={v => onChange(opt.key, Boolean(v))} />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
