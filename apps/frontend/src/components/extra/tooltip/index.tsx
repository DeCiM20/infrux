import type { ReactNode } from "react"
import {
  Tooltip as ShadcnTooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip"

export function Tooltip({ children, text }: { children: ReactNode; text: string }) {
  if (!text) return <>{children}</>
  return (
    <ShadcnTooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </ShadcnTooltip>
  )
}
