import { api } from "~/lib/trpc"
import { WorkloadsCard } from "./workloads-card"

export function WorkloadsSection({ cid }: { cid: string }) {
  const enabled = Boolean(cid)
  const containersQuery = api.containers.list.useQuery({ cid }, { enabled, retry: false })
  const projectsQuery = api.projects.list.useQuery({ cid }, { enabled, retry: false })

  return <WorkloadsCard containers={containersQuery.data} projects={projectsQuery.data} isLoading={containersQuery.isLoading || projectsQuery.isLoading} isError={containersQuery.isError} />
}
