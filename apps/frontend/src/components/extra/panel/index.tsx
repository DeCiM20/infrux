import type { ReactNode } from "react"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card"

export function Panel({
  title,
  description,
  subtitle,
  action,
  actions,
  children,
  className,
}: {
  title?: ReactNode
  description?: string
  subtitle?: string
  action?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  const desc = description ?? subtitle
  const act = action ?? actions
  return (
    <Card className={className}>
      {(title || act) && (
        <CardHeader className="border-b">
          <div>
            {title && <CardTitle>{title}</CardTitle>}
            {desc && <CardDescription>{desc}</CardDescription>}
          </div>
          {act && <CardAction>{act}</CardAction>}
        </CardHeader>
      )}
      <CardContent>{children}</CardContent>
    </Card>
  )
}
