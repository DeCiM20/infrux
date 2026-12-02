import type { ReactNode } from "react"
import { ArrowRight, Box, Check, Server } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Button } from "~/components/ui/button"
import { PAGE_ROUTES, type Page } from "~/context/workspace"
import { cn } from "~/lib/utils"

export function ViewAll({
  page,
  label = "View all",
  onClick,
}: {
  page?: Page
  label?: string
  onClick?: () => void
}) {
  const routerNavigate = useNavigate()
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onClick ?? (() => page && routerNavigate(PAGE_ROUTES[page]))}
    >
      {label}
      <ArrowRight className="size-3.5" />
    </Button>
  )
}

export function ContainerIcon({ className = "" }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-7 items-center justify-center rounded-md border bg-muted text-muted-foreground",
        className,
      )}
    >
      <Box className="size-3.5" />
    </span>
  )
}

export function ServerIcon() {
  return (
    <span className="inline-flex size-7 items-center justify-center rounded-md border bg-muted text-muted-foreground">
      <Server className="size-3.5" />
    </span>
  )
}

export function CheckLine({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <Check className="size-3.5 text-primary" />
      {children}
    </span>
  )
}
