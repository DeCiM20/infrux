import { KeyRound, Package, Plus, RefreshCw, Trash2 } from "lucide-react"
import type React from "react"
import { useState } from "react"
import { toast } from "sonner"
import { ConfirmDialog } from "~/components/extra/confirm-dialog"
import { Field } from "~/components/extra/field"
import { Modal } from "~/components/extra/modal"
import { Select } from "~/components/extra/select"
import { Spinner } from "~/components/extra/spinner"
import { Button } from "~/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { Input } from "~/components/ui/input"
import { useWorkspace } from "~/context/workspace"
import { api, type RouterOutputsClient } from "~/lib/trpc"

type RegistryStatusItem = RouterOutputsClient["registry"]["status"]["registries"][number]
type RegistryProvider = RegistryStatusItem["provider"]

const STATUS_STALE_MS = 10 * 60_000

const PROVIDER_OPTIONS: { value: RegistryProvider; label: string }[] = [{ value: "ghcr", label: "GitHub Container Registry (ghcr.io)" }, { value: "dockerhub", label: "Docker Hub (docker.io)" }, { value: "custom", label: "Custom registry" }]

const PROVIDER_HOSTS: Record<Exclude<RegistryProvider, "custom">, string> = { ghcr: "ghcr.io", dockerhub: "docker.io" }

const PROVIDER_LABELS: Record<RegistryProvider, string> = { ghcr: "GitHub", dockerhub: "Docker Hub", custom: "Custom" }

export function ContainerRegistriesCard() {
  const { active, cid, refetchInstances } = useWorkspace()
  const utils = api.useUtils()

  const configured = active.registries ?? []

  const { data: statusData, isLoading, isFetching } = api.registry.status.useQuery({ cid }, { enabled: Boolean(cid) && configured.length > 0, staleTime: STATUS_STALE_MS, retry: false })

  const mutations = { connect: api.registry.connect.useMutation(), remove: api.registry.remove.useMutation() }

  const [modalOpen, setModalOpen] = useState(false)
  const [provider, setProvider] = useState<RegistryProvider>("ghcr")
  const [registryUrl, setRegistryUrl] = useState("ghcr.io")
  const [username, setUsername] = useState("")
  const [token, setToken] = useState("")
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [removeTarget, setRemoveTarget] = useState<RegistryStatusItem | null>(null)

  const registries: RegistryStatusItem[] = statusData?.registries ?? configured.map(r => ({ ...r, authenticated: false }))

  async function refreshStatus() {
    if (!cid) return
    const fresh = await utils.registry.status.fetch({ cid, force: true })
    utils.registry.status.setData({ cid }, fresh)
  }

  function openAddModal() {
    setProvider("ghcr")
    setRegistryUrl("ghcr.io")
    setUsername("")
    setToken("")
    setModalOpen(true)
  }

  function openReauthModal(item: RegistryStatusItem) {
    setProvider(item.provider)
    setRegistryUrl(item.registryUrl)
    setUsername(item.username)
    setToken("")
    setModalOpen(true)
  }

  function handleProviderChange(next: string) {
    const p = next as RegistryProvider
    setProvider(p)
    if (p !== "custom") setRegistryUrl(PROVIDER_HOSTS[p])
    else if (registryUrl === "ghcr.io" || registryUrl === "docker.io") setRegistryUrl("")
  }

  async function handleRefresh() {
    try {
      await refreshStatus()
      toast.success("Registry status refreshed")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to check registry status")
    }
  }

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault()
    if (!registryUrl.trim() || !username.trim() || !token) return

    try {
      await mutations.connect.mutateAsync({ cid, provider, registryUrl: registryUrl.trim(), username: username.trim(), token })
      await Promise.all([refetchInstances(), refreshStatus()])
      setModalOpen(false)
      setToken("")
      toast.success(`Authenticated with ${registryUrl.trim()}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Registry authentication failed")
    }
  }

  async function handleRemove(item: RegistryStatusItem) {
    setRemovingId(item.id)
    try {
      await mutations.remove.mutateAsync({ cid, registryId: item.id })
      await Promise.all([refetchInstances(), refreshStatus()])
      setRemoveTarget(null)
      toast.success(`Removed ${item.registryUrl}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove registry")
    } finally {
      setRemovingId(null)
    }
  }

  const tokenHint = provider === "ghcr" ? "GitHub Personal Access Token with read:packages scope. Used once for docker login and never stored on Infrux." : provider === "dockerhub" ? "Docker Hub Access Token with Read-only scope. Used once for docker login and never stored on Infrux." : "Registry access token. Used once for docker login on the server and never stored on Infrux."

  return (
    <>
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="text-base">Container registries</CardTitle>
          <CardDescription>Authenticate Docker on this server to pull private images.</CardDescription>
          <CardAction className="flex items-center gap-2">
            {configured.length > 0 && (
              <Button type="button" variant="outline" size="sm" disabled={isFetching || isLoading} onClick={handleRefresh}>
                <RefreshCw className={`size-3.5 ${isFetching ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" onClick={openAddModal}>
              <Plus className="size-3.5" />
              Add registry
            </Button>
          </CardAction>
        </CardHeader>

        <CardContent>
          {configured.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed p-4">
              <div className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-md border bg-muted text-muted-foreground">
                  <Package className="size-4" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-medium text-foreground">No container registries connected</div>
                  <p className="text-xs text-muted-foreground">Connect GitHub Container Registry or Docker Hub to pull private images.</p>
                </div>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={openAddModal}>
                <KeyRound className="size-3.5" />
                Connect registry
              </Button>
            </div>
          ) : isLoading ? (
            <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
              <Spinner size={14} />
              Checking Docker registry authentication...
            </div>
          ) : (
            <div className="grid gap-3">
              {registries.map(item => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex size-8 items-center justify-center rounded-md border bg-muted text-muted-foreground">
                      <Package className="size-4" />
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-medium text-foreground">{item.registryUrl}</span>
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">{PROVIDER_LABELS[item.provider]}</span>
                      </div>
                      <div className="font-mono text-xs text-muted-foreground">{item.username}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${item.authenticated ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400" : "border-amber-500/30 bg-amber-500/10 text-amber-400"}`}>
                      <span className={`size-1.5 rounded-full ${item.authenticated ? "bg-emerald-400" : "bg-amber-400"}`} />
                      {item.authenticated ? "Authenticated" : "Logged out"}
                    </span>

                    {!item.authenticated && (
                      <Button type="button" variant="outline" size="sm" onClick={() => openReauthModal(item)}>
                        Re-authenticate
                      </Button>
                    )}

                    <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${item.registryUrl}`} disabled={mutations.remove.isPending && removingId === item.id} onClick={() => setRemoveTarget(item)} className="text-muted-foreground hover:text-destructive">
                      {mutations.remove.isPending && removingId === item.id ? <Spinner size={14} /> : <Trash2 className="size-3.5" />}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onOpenChange={open => {
          setModalOpen(open)
          if (!open) setToken("")
        }}
        title="Connect container registry"
        description="Run docker login on this server using an access token."
      >
        <form className="grid gap-4" onSubmit={handleConnect}>
          <Field label="Provider">
            <Select label="Provider" value={provider} onChange={handleProviderChange} options={PROVIDER_OPTIONS} />
          </Field>

          <Field label="Registry host">
            <Input required disabled={provider !== "custom"} value={registryUrl} onChange={e => setRegistryUrl(e.target.value)} placeholder="registry.example.com" className="font-mono text-xs" />
          </Field>

          <Field label="Username">
            <Input required value={username} onChange={e => setUsername(e.target.value)} placeholder="your-username" />
          </Field>

          <Field label="Access token" hint={tokenHint}>
            <Input type="password" required value={token} onChange={e => setToken(e.target.value)} placeholder="ghp_... or dckr_pat_..." />
          </Field>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" disabled={mutations.connect.isPending} onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutations.connect.isPending || !registryUrl.trim() || !username.trim() || !token}>
              {mutations.connect.isPending && <Spinner size={14} />}
              {mutations.connect.isPending ? "Authenticating..." : "Connect registry"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={open => !open && setRemoveTarget(null)}
        title="Remove Container Registry?"
        description={`This will log out and remove "${removeTarget?.registryUrl}" (${removeTarget?.username}) from ${active.name}.`}
        confirmLabel="Remove registry"
        loading={mutations.remove.isPending}
        onConfirm={() => {
          if (removeTarget) return handleRemove(removeTarget)
        }}
      />
    </>
  )
}
