import { Plus } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { PageHeading } from "~/components/extra/page-heading"
import { Button } from "~/components/ui/button"
import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"
import { DangerZoneCard } from "./danger-zone-card"
import { PreferencesCard } from "./preferences-card"
import { ContainerRegistriesCard } from "./registries-card"
import { ServerConnectionCard } from "./server-connection-card"

export default function Settings() {
  const navigate = useNavigate()
  const { cid } = useWorkspace()

  const { data: status, refetch: refetchStatus } = api.instance.status.useQuery({ cid }, { enabled: Boolean(cid), retry: false })

  const connected = status ? status.connected : false

  return (
    <>
      <PageHeading title="Settings" description="Manage workspace preferences and server connection.">
        <Button variant="default" onClick={() => navigate("/instances/new")}>
          <Plus className="size-4" />
          Add server
        </Button>
      </PageHeading>

      <div className="grid gap-6">
        <PreferencesCard />
        <ServerConnectionCard connected={connected} onStatusChange={refetchStatus} />
        <ContainerRegistriesCard />
        <DangerZoneCard connected={connected} onStatusChange={refetchStatus} />
      </div>
    </>
  )
}
