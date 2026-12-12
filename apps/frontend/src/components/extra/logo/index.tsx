import { Layers3 } from "lucide-react"
import { cn } from "~/lib/utils"

export function Logo({ size = 25, className = "", iconOnly = false }: { size?: number; className?: string; iconOnly?: boolean }) {
  return (
    <span className={cn("text-foreground inline-flex items-center gap-2 font-bold tracking-tight", className)}>
      <Layers3 size={size} strokeWidth={2.2} className="text-primary shrink-0" />
      {!iconOnly && (
        <span>
          infrux<span className="text-primary">.</span>
        </span>
      )}
    </span>
  )
}
