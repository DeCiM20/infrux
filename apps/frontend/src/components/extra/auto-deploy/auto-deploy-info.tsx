import { ChevronDown, ChevronUp, Info } from "lucide-react"
import { useState } from "react"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"

const STEPS = [{ step: "1", title: "Check registry", description: "Pulls image metadata on your schedule and compares its digest against the running container." }, { step: "2", title: "Deploy if updated", description: "Recreates the stack only when a newer image is found-no unnecessary restarts." }, { step: "3", title: "Auto-rollback guard", description: "If a new container crashes or fails health checks on startup, the previous image is restored." }] as const

export function AutoDeployInfo({ defaultOpen = true }: { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className="rounded-lg bg-muted/30 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Info size={15} className="shrink-0 text-primary" />
          <span className="text-xs font-medium text-foreground">How Auto Deployment works</span>
          <Badge variant="secondary" className="text-[10px] font-normal">
            Cron-backed
          </Badge>
        </div>
        <Button type="button" variant="ghost" size="xs" className="h-7 gap-1 px-2 text-xs text-muted-foreground" onClick={() => setOpen(v => !v)}>
          {open ? "Hide" : "Details"}
          {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </Button>
      </div>

      {open && (
        <div className="mt-3.5 grid gap-4 border-t border-border/50 pt-3.5 lg:grid-cols-3">
          {STEPS.map(item => {
            return (
              <div key={item.step} className="flex items-start gap-3">
                <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  {item.step}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium text-foreground">{item.title}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">{item.description}</p>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
