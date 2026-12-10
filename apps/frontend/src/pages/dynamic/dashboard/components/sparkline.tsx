import { cn } from "cn"
import { useId } from "react"
import { getThresholdLevel, type ThresholdLevel } from "../utils"

interface SparklineProps {
  values: number[]
  min?: number
  max?: number
  className?: string
  height?: number
}

export function Sparkline({ values, min = 0, max, className, height = 34 }: SparklineProps) {
  const gradId = useId()
  const width = 160

  if (values.length < 2) {
    return (
      <div className={cn("flex items-center text-[11px] text-muted-foreground/60", className)} style={{ height }}>
        <div className="h-px w-full border-t border-dashed border-border" />
      </div>
    )
  }

  const lo = min
  const computedMax = max ?? Math.max(...values, lo + 1)
  const hi = computedMax <= lo ? lo + 1 : computedMax
  const padY = 3

  const points = values.map((val, idx) => {
    const x = (idx / (values.length - 1)) * width
    const clamped = Math.min(hi, Math.max(lo, val))
    const ratio = (clamped - lo) / (hi - lo)
    const y = height - padY - ratio * (height - padY * 2)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })

  const linePoints = points.join(" ")
  const areaPoints = `0,${height} ${linePoints} ${width},${height}`

  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={cn("w-full overflow-visible", className)} style={{ height }} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.24" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill={`url(#${gradId})`} />
      <polyline points={linePoints} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const BAR_COLORS: Record<ThresholdLevel, string> = { normal: "bg-primary", warn: "bg-amber-500", critical: "bg-destructive" }

export function UsageBar({ percent, className }: { percent: number; className?: string }) {
  const clamped = Math.min(100, Math.max(0, percent))
  const level = getThresholdLevel(clamped)

  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div className={cn("h-full rounded-full transition-all duration-500", BAR_COLORS[level])} style={{ width: `${clamped}%` }} />
    </div>
  )
}
