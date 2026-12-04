import { Server } from "lucide-react"
import { Spinner } from "~/components/extra/spinner"

export default function LoadingPage() {
  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-3 p-6">
      <div className="flex size-11 items-center justify-center rounded-xl border bg-card text-primary shadow-xs">
        <Server className="size-5" />
      </div>
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Spinner size={14} />
        <span>Loading workspace...</span>
      </div>
    </div>
  )
}
