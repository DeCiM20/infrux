import type { ReactNode } from "react"

export function PageHeading({
  title,
  description,
  subtitle,
  children,
  actions,
}: {
  title: string
  description?: string
  subtitle?: string
  children?: ReactNode
  actions?: ReactNode
}) {
  const sub = description ?? subtitle
  const act = children ?? actions
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
      </div>
      {act && <div className="flex items-center gap-2">{act}</div>}
    </div>
  )
}
