import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Modal } from "~/components/extra/modal"
import { Spinner } from "~/components/extra/spinner"
import { Button } from "~/components/ui/button"
import { Card, CardContent } from "~/components/ui/card"
import { Checkbox } from "~/components/ui/checkbox"
import { Label } from "~/components/ui/label"
import { Separator } from "~/components/ui/separator"
import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"

export function DangerZoneCard({ connected, onStatusChange }: { connected: boolean; onStatusChange: () => Promise<unknown> }) {
  const navigate = useNavigate()
  const { active, cid, instances, setCid, refetchInstances } = useWorkspace()

  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleteKey, setDeleteKey] = useState(true)

  const mutations = { disconnect: api.instance.disconnect.useMutation(), remove: api.instance.remove.useMutation() }

  async function handleDisconnect() {
    try {
      await mutations.disconnect.mutateAsync({ cid })
      await onStatusChange()
      toast.success(`Disconnected from ${active.name}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to disconnect server")
    }
  }

  async function handleDelete() {
    try {
      const remaining = instances.filter(inst => inst.id !== cid)
      await mutations.remove.mutateAsync({ cid, key: deleteKey })
      setDeleteModalOpen(false)
      if (remaining[0]) setCid(remaining[0].id)
      await refetchInstances()
      toast.success(`Deleted ${active.name}`)
      navigate(remaining.length > 0 ? "/" : "/instances/new")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete server")
    }
  }

  return (
    <>
      <Card>
        <CardContent className="grid gap-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-sm font-medium text-foreground">Disconnect server</div>
              <p className="text-xs text-muted-foreground">Close the active SSH session for this server. It will reconnect automatically on the next action.</p>
            </div>
            <Button type="button" variant="outline" disabled={!connected || mutations.disconnect.isPending} onClick={handleDisconnect} className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive">
              {mutations.disconnect.isPending && <Spinner size={14} />}
              Disconnect
            </Button>
          </div>

          <Separator />

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-sm font-medium text-foreground">Delete server</div>
              <p className="text-xs text-muted-foreground">Permanently remove this server configuration from Infrux. Your VPS and running containers will not be affected.</p>
            </div>
            <Button type="button" variant="destructive" disabled={mutations.remove.isPending} onClick={() => setDeleteModalOpen(true)}>
              Delete server
            </Button>
          </div>
        </CardContent>
      </Card>

      <Modal open={deleteModalOpen} onOpenChange={setDeleteModalOpen} title={`Delete "${active.name}"?`} description={`This will remove ${active.username}@${active.host}:${active.port} from Infrux.`}>
        <div className="grid gap-4">
          <Label className="flex items-center gap-2 text-xs">
            <Checkbox checked={deleteKey} onCheckedChange={v => setDeleteKey(Boolean(v))} />
            Also delete the stored SSH private key and known_hosts entry
          </Label>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={mutations.remove.isPending} onClick={() => setDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" disabled={mutations.remove.isPending} onClick={handleDelete}>
              {mutations.remove.isPending && <Spinner size={14} />}
              {mutations.remove.isPending ? "Deleting..." : "Delete server"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
