export type SchedulePreset = "every-5m" | "hourly" | "daily" | "weekly" | "monthly" | "custom"

// Common schedule presets shown in the Cron Job form dropdown
export const SCHEDULE_PRESETS: { value: SchedulePreset; label: string; defaultExpr: string }[] = [{ value: "every-5m", label: "Every few minutes", defaultExpr: "*/5 * * * *" }, { value: "hourly", label: "Hourly", defaultExpr: "0 * * * *" }, { value: "daily", label: "Daily", defaultExpr: "0 2 * * *" }, { value: "weekly", label: "Weekly", defaultExpr: "0 3 * * 0" }, { value: "monthly", label: "Monthly", defaultExpr: "0 3 1 * *" }, { value: "custom", label: "Custom cron", defaultExpr: "0 2 * * *" }]

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

// Match a 5-field cron expression back to one of the UI presets
export function detectPreset(expr: string): SchedulePreset {
  const parts = expr.trim().split(/\s+/)
  if (parts.length !== 5) return "custom"
  const [min, hour, dom, mon, dow] = parts
  if (/^\*\/\d+$/.test(min!) && hour === "*" && dom === "*" && mon === "*" && dow === "*") return "every-5m"
  if (/^\d+$/.test(min!) && hour === "*" && dom === "*" && mon === "*" && dow === "*") return "hourly"
  if (/^\d+$/.test(min!) && /^\d+$/.test(hour!) && dom === "*" && mon === "*" && dow === "*") return "daily"
  if (/^\d+$/.test(min!) && /^\d+$/.test(hour!) && dom === "*" && mon === "*" && /^[0-6]$/.test(dow!)) return "weekly"
  if (/^\d+$/.test(min!) && /^\d+$/.test(hour!) && /^\d+$/.test(dom!) && mon === "*" && dow === "*") return "monthly"
  return "custom"
}

// Extract human-readable picker values from a 5-field cron expression
export function parseScheduleParts(expr: string) {
  const [min = "0", hour = "2", dom = "1", , dow = "0"] = expr.trim().split(/\s+/)
  const intervalMins = min.startsWith("*/") ? min.slice(2) : "5"
  const safeMin = /^\d+$/.test(min) ? String(Math.min(59, Math.max(0, Number(min)))).padStart(2, "0") : "00"
  const safeHour = /^\d+$/.test(hour) ? String(Math.min(23, Math.max(0, Number(hour)))).padStart(2, "0") : "02"
  return {
    intervalMins,
    minute: safeMin,
    time: `${safeHour}:${safeMin}`,
    weekday: /^[0-6]$/.test(dow) ? dow : "0",
    dayOfMonth: /^\d+$/.test(dom) ? dom : "1",
  }
}

// Build a 5-field cron expression from human-readable picker values
export function buildPresetCron(preset: SchedulePreset, opts: { intervalMins: string; minute: string; time: string; weekday: string; dayOfMonth: string }): string {
  const [hhRaw = "02", mmRaw = "00"] = opts.time.split(":")
  const hh = String(Number(hhRaw) || 0)
  const mm = String(Number(mmRaw) || 0)
  if (preset === "every-5m") return `*/${Number(opts.intervalMins) || 5} * * * *`
  if (preset === "hourly") return `${Number(opts.minute) || 0} * * * *`
  if (preset === "daily") return `${mm} ${hh} * * *`
  if (preset === "weekly") return `${mm} ${hh} * * ${opts.weekday}`
  if (preset === "monthly") return `${mm} ${hh} ${opts.dayOfMonth} * *`
  return `${mm} ${hh} * * *`
}

// Convert a 5-field cron expression into a human-readable summary for the UI
export function describeCron(expr: string): string {
  const parts = expr.trim().split(/\s+/)
  if (parts.length !== 5) return "Invalid cron expression"
  const [min, hour, dom, mon, dow] = parts

  if (min === "*" && hour === "*" && dom === "*" && mon === "*" && dow === "*") return "Every minute"
  if (min?.startsWith("*/") && hour === "*" && dom === "*" && mon === "*" && dow === "*") return `Every ${min.slice(2)} minutes`
  if (/^\d+$/.test(min!) && hour === "*" && dom === "*" && mon === "*" && dow === "*") return `Hourly at minute :${min!.padStart(2, "0")}`
  if (/^\d+$/.test(min!) && /^\d+$/.test(hour!)) {
    const time = `${hour!.padStart(2, "0")}:${min!.padStart(2, "0")} UTC`
    if (dom === "*" && mon === "*" && dow === "*") return `Every day at ${time}`
    if (dom === "*" && mon === "*" && /^[0-6]$/.test(dow!)) return `Every ${WEEKDAYS[Number(dow)]} at ${time}`
    
    if (/^\d+$/.test(dom!) && mon === "*" && dow === "*") return `Monthly on day ${dom} at ${time}`
  }
  return `Custom schedule (${expr})`
}
