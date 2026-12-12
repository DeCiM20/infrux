import { RefreshCw } from "lucide-react"
import { PageHeading } from "~/components/extra/page-heading"
import { Button } from "~/components/ui/button"
import { useWorkspace } from "~/context/workspace"
import { MetricsSection } from "./components/metrics-section"
import { OpsSecuritySection } from "./components/ops-security-section"
import { RecentDeploymentsSection } from "./components/recent-deployments-section"
import { ServerHeroSection } from "./components/server-hero-section"
import { WorkloadsSection } from "./components/workloads-section"
import { useOverviewRefresh } from "./use-overview-refresh"

export default function Overview() {
  const { cid } = useWorkspace()
  const { isRefreshing, refreshAll } = useOverviewRefresh(cid)

  return (
    <>
      <PageHeading title="Overview" description="Your infrastructure, at a glance.">
        <Button variant="secondary" onClick={refreshAll} disabled={isRefreshing}>
          <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
          Refresh
        </Button>
      </PageHeading>

      <ServerHeroSection />

      <MetricsSection cid={cid} onRetry={refreshAll} retrying={isRefreshing} />

      <div className="grid gap-4 lg:grid-cols-2">
        <WorkloadsSection cid={cid} />
        <RecentDeploymentsSection cid={cid} />
      </div>

      <OpsSecuritySection cid={cid} />
    </>
  )
}
