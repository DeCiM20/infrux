import { useCallback, useState } from "react"
import { api } from "~/lib/trpc"

export function useOverviewRefresh(cid: string) {
  const utils = api.useUtils()
  const [refreshingAll, setRefreshingAll] = useState(false)

  const query = api.analytics.metrics.useQuery({ cid }, { enabled: Boolean(cid), refetchInterval: 300_000, retry: false })

  const refreshAll = useCallback(async () => {
    if (!cid) return
    setRefreshingAll(true)
    try {
      const [freshMetrics, freshRegistry, freshContainers, freshProjects, freshFirewall, freshCron, freshPorts, freshImages] = await Promise.all([utils.analytics.metrics.fetch({ cid, force: true }), utils.registry.status.fetch({ cid, force: true }), utils.containers.list.fetch({ cid, force: true }), utils.projects.list.fetch({ cid, force: true }), utils.firewall.status.fetch({ cid, force: true }), utils.cron.list.fetch({ cid, force: true }), utils.processes.ports.fetch({ cid, force: true }), utils.images.list.fetch({ cid, force: true })])

      utils.analytics.metrics.setData({ cid }, freshMetrics)
      utils.registry.status.setData({ cid }, freshRegistry)
      utils.containers.list.setData({ cid }, freshContainers)
      utils.projects.list.setData({ cid }, freshProjects)
      utils.firewall.status.setData({ cid }, freshFirewall)
      utils.cron.list.setData({ cid }, freshCron)
      utils.processes.ports.setData({ cid }, freshPorts)
      utils.images.list.setData({ cid }, freshImages)

      await Promise.all([utils.setup.status.invalidate({ cid }), utils.deployments.list.invalidate({ cid })])
    } finally {
      setRefreshingAll(false)
    }
  }, [cid, utils])

  return { isRefreshing: refreshingAll || query.isFetching, refreshAll }
}
