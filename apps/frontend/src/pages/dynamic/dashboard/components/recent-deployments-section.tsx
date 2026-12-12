import { api } from "~/lib/trpc"
import { RecentDeploymentsCard } from "./recent-deployments-card"

export function RecentDeploymentsSection({ cid }: { cid: string }) {
  const deploymentsQuery = api.deployments.list.useQuery({ cid }, { enabled: Boolean(cid), retry: false })

  return <RecentDeploymentsCard deployments={deploymentsQuery.data} isLoading={deploymentsQuery.isLoading} />
}
