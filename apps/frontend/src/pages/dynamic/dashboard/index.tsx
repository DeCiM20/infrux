import { RefreshCw } from "lucide-react"
import { useState } from "react"
import { PageHeading } from "~/components/extra/page-heading"
import { Button } from "~/components/ui/button"
import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"
import { MetricsGrid } from "./components/metrics-grid"
import { OpsSecurityCard } from "./components/ops-security-card"
import { RecentDeploymentsCard } from "./components/recent-deployments-card"
import { ServerHeroCard } from "./components/server-hero-card"
import { WorkloadsCard } from "./components/workloads-card"

export default function Overview() {
  const { active, cid } = useWorkspace()
  const utils = api.useUtils()
  const [refreshingAll, setRefreshingAll] = useState(false)

  const metricsQuery = api.analytics.metrics.useQuery({ cid }, { refetchInterval: 300_000, retry: false })
  const setupQuery = api.setup.status.useQuery({ cid }, { retry: false })
  const registryQuery = api.registry.status.useQuery({ cid }, { retry: false })
  const containersQuery = api.containers.list.useQuery({ cid }, { retry: false })
  const projectsQuery = api.projects.list.useQuery({ cid }, { retry: false })
  const deploymentsQuery = api.deployments.list.useQuery({ cid }, { retry: false })
  const firewallQuery = api.firewall.status.useQuery({ cid }, { retry: false })
  const cronQuery = api.cron.list.useQuery({ cid }, { retry: false })
  const portsQuery = api.processes.ports.useQuery({ cid }, { retry: false })
  const imagesQuery = api.images.list.useQuery({ cid }, { retry: false })

  async function handleForceRefresh() {
    setRefreshingAll(true)
    try {
      const fresh = await utils.analytics.metrics.fetch({ cid, force: true })
      utils.analytics.metrics.setData({ cid }, fresh)
      await Promise.all([utils.setup.status.invalidate({ cid }), utils.registry.status.invalidate({ cid }), utils.containers.list.invalidate({ cid }), utils.projects.list.invalidate({ cid }), utils.deployments.list.invalidate({ cid }), utils.firewall.status.invalidate({ cid }), utils.cron.list.invalidate({ cid }), utils.processes.ports.invalidate({ cid }), utils.images.list.invalidate({ cid })])
    } finally {
      setRefreshingAll(false)
    }
  }

  const isRefreshing = refreshingAll || metricsQuery.isFetching
  const registryConnected = registryQuery.data?.registries.some(r => r.authenticated) ?? false
  const stoppedContainers = containersQuery.data?.filter(c => c.status === "Stopped").length ?? 0
  const failedDeployments = deploymentsQuery.data?.slice(0, 5).filter(d => d.status === "Failed").length ?? 0

  return (
    <>
      <PageHeading title="Overview" description="Your infrastructure, at a glance.">
        <Button variant="secondary" onClick={handleForceRefresh} disabled={isRefreshing}>
          <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
          Refresh
        </Button>
      </PageHeading>

      <ServerHeroCard active={active} metrics={metricsQuery.data} metricsError={metricsQuery.isError} setup={setupQuery.data} setupLoading={setupQuery.isLoading} registryConnected={registryConnected} stoppedContainers={stoppedContainers} failedDeployments={failedDeployments} />

      <MetricsGrid metrics={metricsQuery.data} isLoading={metricsQuery.isLoading} isError={metricsQuery.isError} errorMessage={metricsQuery.error?.message} onRetry={handleForceRefresh} retrying={isRefreshing} imageCount={imagesQuery.data?.length} />

      <div className="grid gap-4 lg:grid-cols-2">
        <WorkloadsCard containers={containersQuery.data} projects={projectsQuery.data} isLoading={containersQuery.isLoading || projectsQuery.isLoading} isError={containersQuery.isError} />
        <RecentDeploymentsCard deployments={deploymentsQuery.data} isLoading={deploymentsQuery.isLoading} />
      </div>

      <OpsSecurityCard firewall={firewallQuery.data} firewallLoading={firewallQuery.isLoading} cron={cronQuery.data} cronLoading={cronQuery.isLoading} ports={portsQuery.data} portsLoading={portsQuery.isLoading} />
    </>
  )
}
