import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"
import { ServerHeroCard } from "./server-hero-card"

export function ServerHeroSection() {
  const { active, cid } = useWorkspace()
  const enabled = Boolean(cid)

  const metricsQuery = api.analytics.metrics.useQuery({ cid }, { enabled, refetchInterval: 300_000, retry: false })
  const setupQuery = api.setup.status.useQuery({ cid }, { enabled, retry: false })
  const registryQuery = api.registry.status.useQuery({ cid }, { enabled, retry: false })
  const containersQuery = api.containers.list.useQuery({ cid }, { enabled, retry: false })
  const deploymentsQuery = api.deployments.list.useQuery({ cid }, { enabled, retry: false })

  const registryConnected = registryQuery.data?.registries.some(r => r.authenticated) ?? false
  const stoppedContainers = containersQuery.data?.filter(c => c.status === "Stopped").length ?? 0
  const failedDeployments = deploymentsQuery.data?.slice(0, 5).filter(d => d.status === "Failed").length ?? 0

  return <ServerHeroCard active={active} metrics={metricsQuery.data} metricsError={metricsQuery.isError} setup={setupQuery.data} setupLoading={setupQuery.isLoading} registryConnected={registryConnected} stoppedContainers={stoppedContainers} failedDeployments={failedDeployments} />
}
