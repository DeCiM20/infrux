import { api } from "~/lib/trpc"
import { OpsSecurityCard } from "./ops-security-card"

export function OpsSecuritySection({ cid }: { cid: string }) {
  const enabled = Boolean(cid)
  const firewallQuery = api.firewall.status.useQuery({ cid }, { enabled, retry: false })
  const cronQuery = api.cron.list.useQuery({ cid }, { enabled, retry: false })
  const portsQuery = api.processes.ports.useQuery({ cid }, { enabled, retry: false })

  return <OpsSecurityCard firewall={firewallQuery.data} firewallLoading={firewallQuery.isLoading} cron={cronQuery.data} cronLoading={cronQuery.isLoading} ports={portsQuery.data} portsLoading={portsQuery.isLoading} />
}
