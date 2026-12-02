import type { ReactNode } from "react"
import { Badge as ShadcnBadge } from "~/components/ui/badge"

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode
  tone?: "green" | "amber" | "red" | "neutral" | "blue"
  className?: string
}) {
  const variant =
    tone === "red"
      ? "destructive"
      : tone === "green"
        ? "default"
        : tone === "blue"
          ? "outline"
          : "secondary"
  return (
    <ShadcnBadge variant={variant} className={className}>
      {children}
    </ShadcnBadge>
  )
}

export function Status({ status }: { status: string }) {
  const isOk = /^(running|healthy|success|connected|active)$/i.test(status)
  const isErr = /fail|error|offline|disconnected/i.test(status)

  return (
    <ShadcnBadge variant={isErr ? "destructive" : isOk ? "default" : "secondary"}>
      {status}
    </ShadcnBadge>
  )
}
