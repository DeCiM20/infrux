import { AlertTriangle, ArrowUpRight, RefreshCw } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert"
import { Button } from "~/components/ui/button"

interface AutoDeployCronGuardProps {
  installed: boolean
  serviceActive: boolean
  isLoading: boolean
  onRefresh?: () => void
  isRefreshing?: boolean
}

export function AutoDeployCronGuard({ installed, serviceActive, isLoading, onRefresh, isRefreshing }: AutoDeployCronGuardProps) {
  const navigate = useNavigate()

  if (isLoading || (installed && serviceActive)) return null

  const title = !installed ? "Cron is not installed on this server" : "Cron service is not running"
  const description = !installed ? "Auto Deployment relies on the server's system crontab to periodically check for new container images. Install and enable cron first to use this feature." : "Cron is installed on this server, but the background cron daemon is currently inactive. Start the cron service on the Cron Jobs page before enabling Auto Deployment."

  return (
    <Alert variant="warning">
      <AlertTriangle />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="gap-3">
        <p>{description}</p>
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <Button type="button" size="sm" variant="outline" onClick={() => navigate("/cron")}>
            Go to Cron Setup
            <ArrowUpRight size={13} />
          </Button>
          {onRefresh && (
            <Button type="button" size="sm" variant="ghost" disabled={isRefreshing} onClick={onRefresh}>
              <RefreshCw size={13} className={isRefreshing ? "animate-spin" : ""} />
              Re-check status
            </Button>
          )}
        </div>
      </AlertDescription>
    </Alert>
  )
}
