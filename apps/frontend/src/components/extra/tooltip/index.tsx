import type { ReactNode } from "react"
import {
  Tooltip as ShadcnTooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip"

export function Tooltip({ children, text, className }: { children: ReactNode; text: string; className?: string }) {
  if (!text) return <>{children}</>
  return (
    <ShadcnTooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent className={className}>{text}</TooltipContent>
    </ShadcnTooltip>
  )
}
