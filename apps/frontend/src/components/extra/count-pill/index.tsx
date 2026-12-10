import { cn } from "~/lib/utils"

export function CountPill({ value, className }: { value: number | string; className?: string }) {
  return <span className={cn("inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground/10 px-1.5 font-mono text-[10px] font-medium leading-none text-foreground/80 tabular-nums", className)}>{value}</span>
}
