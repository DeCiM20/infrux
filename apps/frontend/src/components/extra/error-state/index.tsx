import { AlertTriangle, RefreshCw } from "lucide-react"
import { Button } from "~/components/ui/button"
import { Card, CardContent } from "~/components/ui/card"

export function ErrorState({ title, message, onRetry, retrying = false }: { title: string; message?: string; onRetry?: () => void; retrying?: boolean }) {
  return (
    <Card className="border-destructive/30">
      <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center">
        <div className="flex size-10 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <p className="max-w-lg font-mono text-xs text-muted-foreground">{message || "SSH connection error"}</p>
        </div>
        {onRetry && (
          <Button type="button" size="sm" variant="outline" disabled={retrying} onClick={onRetry} className="mt-1">
            <RefreshCw className={`size-3.5 ${retrying ? "animate-spin" : ""}`} />
            {retrying ? "Retrying..." : "Retry"}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
