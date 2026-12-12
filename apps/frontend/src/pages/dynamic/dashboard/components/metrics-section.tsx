import { api } from "~/lib/trpc"
import { MetricsGrid } from "./metrics-grid"

interface MetricsSectionProps {
  cid: string
  onRetry: () => void
  retrying: boolean
}

export function MetricsSection({ cid, onRetry, retrying }: MetricsSectionProps) {
  const enabled = Boolean(cid)
  const metricsQuery = api.analytics.metrics.useQuery({ cid }, { enabled, refetchInterval: 300_000, retry: false })
  const imagesQuery = api.images.list.useQuery({ cid }, { enabled, retry: false })

  return <MetricsGrid metrics={metricsQuery.data} isLoading={metricsQuery.isLoading} isError={metricsQuery.isError} errorMessage={metricsQuery.error?.message} onRetry={onRetry} retrying={retrying} imageCount={imagesQuery.data?.length} />
}
