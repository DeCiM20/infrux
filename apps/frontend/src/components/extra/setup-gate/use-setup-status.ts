import { useRef, useState } from "react"
import { toast } from "sonner"
import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"

export type SetupStep = "bootstrap" | "traefik"

export function useSetupStatus(step: SetupStep) {
  const { active, cid, refetchInstances } = useWorkspace()
  const utils = api.useUtils()
  const [lastOutput, setLastOutput] = useState("")
  const wasRunningRef = useRef(false)

  const query = api.setup.status.useQuery(
    { cid },
    {
      retry: false,
      staleTime: 30_000,
      refetchInterval: q => {
        const isRunning = q.state.data?.activeTask?.status === "running"
        if (isRunning) {
          wasRunningRef.current = true
          return 2500
        }
        if (wasRunningRef.current) {
          wasRunningRef.current = false
          if (step === "traefik") {
            void utils.deployments.networks.invalidate({ cid })
            void utils.firewall.status.invalidate({ cid })
          }
        }
        return false
      },
    },
  )

  const mutation = api.setup.run.useMutation()
  const task = query.data?.activeTask?.step === step ? query.data.activeTask : null

  const running = mutation.isPending || task?.status === "running"
  const failed = task?.status === "failed"
  const output = lastOutput || task?.output || ""

  async function execute({ label, ...opts }: { label: string; appsDir?: string; acmeEmail?: string }) {
    try {
      setLastOutput("")
      const res = await mutation.mutateAsync({ cid, step, sshPort: active.port, ...opts })
      if (res.alreadyRunning) toast.info(`${label} is already running in the background`)
      else toast.success(`Started ${label} in the background`)
      await Promise.all([query.refetch(), refetchInstances()])
    } catch (err) {
      const msg = err instanceof Error ? err.message : `${label} failed`
      setLastOutput(msg)
      toast.error(msg)
    }
  }

  return { active, status: query.data, isLoading: query.isLoading, isFetching: query.isFetching, isError: query.isError, error: query.error, refetch: query.refetch, running, failed, output, execute }
}
