import { ArrowDownToLine, Package, RefreshCw, Trash2 } from "lucide-react"
import { useState } from "react"
import { Link } from "react-router-dom"
import { toast } from "sonner"
import { Menu } from "~/components/extra/action-menu"
import { ConfirmDialog } from "~/components/extra/confirm-dialog"
import { CopyButton } from "~/components/extra/copy-button"
import { CountPill } from "~/components/extra/count-pill"
import { Empty } from "~/components/extra/empty-state"
import { ErrorState } from "~/components/extra/error-state"
import { Field } from "~/components/extra/field"
import { Modal } from "~/components/extra/modal"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { SearchInput } from "~/components/extra/search-input"
import { Select } from "~/components/extra/select"
import { DockerSetupGate } from "~/components/extra/setup-gate"
import { Spinner } from "~/components/extra/spinner"
import { Badge } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"
import { useWorkspace } from "~/context/workspace"
import { api, type RouterOutputsClient } from "~/lib/trpc"
import { ImagesLoader } from "./loader"

type ImageItem = RouterOutputsClient["images"]["list"][number]

export default function Images() {
  return (
    <DockerSetupGate title="Images" description="Manage Docker images cached on this host.">
      <ImagesContent />
    </DockerSetupGate>
  )
}

function ImagesContent() {
  const { active, cid } = useWorkspace()
  const utils = api.useUtils()

  const { data: images, isLoading, isFetching, isError, error } = api.images.list.useQuery({ cid }, { retry: false })

  const mutations = { pull: api.images.pull.useMutation(), remove: api.images.remove.useMutation(), prune: api.images.prune.useMutation() }

  const busy = Object.values(mutations).some(m => m.isPending)

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState("All images")
  const [pullOpen, setPullOpen] = useState(false)
  const [repository, setRepository] = useState("")
  const [tag, setTag] = useState("latest")
  const [removeTarget, setRemoveTarget] = useState<ImageItem | null>(null)
  const [pruneOpen, setPruneOpen] = useState(false)

  async function refreshList(force = true) {
    const fresh = await utils.images.list.fetch({ cid, force })
    utils.images.list.setData({ cid }, fresh)
  }

  if (isLoading) return <ImagesLoader />

  if (isError || !images) {
    return (
      <>
        <PageHeading title="Images" description="Manage Docker images cached on this host.">
          <Button variant="secondary" onClick={() => refreshList(true)} disabled={isFetching}>
            <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
            Retry
          </Button>
        </PageHeading>
        <ErrorState title="Failed to fetch images" message={error?.message} onRetry={() => refreshList(true)} retrying={isFetching} />
      </>
    )
  }

  const visible = images.filter(i => (filter === "All images" || (filter === "In use" ? i.used : !i.used)) && `${i.repository}:${i.tag}`.toLowerCase().includes(query.toLowerCase()))

  const totalMb = images.reduce((sum, i) => sum + i.sizeMb, 0)
  const unusedCount = images.filter(i => !i.used).length

  async function handlePull(e: React.FormEvent) {
    e.preventDefault()
    if (!repository.trim()) return
    try {
      await mutations.pull.mutateAsync({ cid, repository: repository.trim(), tag: tag.trim() || "latest" })
      toast.success(`Pulled ${repository.trim()}:${tag.trim() || "latest"}`)
      setPullOpen(false)
      setRepository("")
      setTag("latest")
      await refreshList(true)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to pull image")
    }
  }

  async function handleRemove(img: ImageItem) {
    try {
      await mutations.remove.mutateAsync({ cid, imageId: img.id })
      setRemoveTarget(null)
      toast.success(`Removed ${img.repository}:${img.tag}`)
      await refreshList(true)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove image")
    }
  }

  async function handlePrune() {
    try {
      await mutations.prune.mutateAsync({ cid })
      setPruneOpen(false)
      toast.success("Pruned unused images")
      await refreshList(true)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to prune images")
    }
  }

  const stats = [{ label: "Total Images", value: images.length }, { label: "In Use", value: images.length - unusedCount }, { label: "Unused", value: unusedCount }, { label: "Total Size", value: `${totalMb} MB` }]

  return (
    <>
      <PageHeading title="Images" description="Manage Docker images cached on this host.">
        <Button variant="secondary" onClick={() => refreshList(true)} disabled={isFetching}>
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
        {unusedCount > 0 && (
          <Button variant="secondary" disabled={busy} onClick={() => setPruneOpen(true)}>
            {mutations.prune.isPending ? <Spinner size={14} /> : <Trash2 size={14} />}
            Prune unused
            <CountPill value={unusedCount} />
          </Button>
        )}
        <Button variant="default" onClick={() => setPullOpen(true)}>
          <ArrowDownToLine size={15} />
          Pull image
        </Button>
      </PageHeading>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(stat => (
          <Panel key={stat.label} className="p-4">
            <div className="text-xs text-muted-foreground">{stat.label}</div>
            <div className="mt-1 text-2xl font-semibold tracking-tight">{stat.value}</div>
          </Panel>
        ))}
      </div>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <SearchInput value={query} onChange={setQuery} placeholder="Search images..." className="w-full max-w-xs" />
          <Select value={filter} onChange={setFilter} options={["All images", "In use", "Unused"]} className="w-36" />
        </div>

        {visible.length === 0 ? (
          <Empty
            icon={<Package size={18} />}
            title="No images found"
            description="Pull a Docker image or adjust your search filter."
            action={
              <Button variant="default" onClick={() => setPullOpen(true)}>
                <ArrowDownToLine size={14} />
                Pull image
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Repository</TableHead>
                <TableHead>Tag</TableHead>
                <TableHead>Image ID</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Size</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map(img => (
                <TableRow key={`${img.id}-${img.repository}-${img.tag}`}>
                  <TableCell className="font-medium">{img.repository}</TableCell>
                  <TableCell>
                    <Badge>{img.tag}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      {img.id.slice(0, 19)}
                      <CopyButton value={img.id} />
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge tone={img.used ? "green" : "neutral"}>{img.used ? "In use" : "Unused"}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{img.sizeMb} MB</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{img.created}</TableCell>
                  <TableCell>
                    <Menu items={[{ label: "Remove image", icon: <Trash2 size={14} />, danger: true, disabled: img.used || busy, onClick: () => setRemoveTarget(img) }]} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Modal open={pullOpen} onOpenChange={setPullOpen} title="Pull Docker image">
        <form onSubmit={handlePull} className="grid gap-4">
          <Field label="Repository">
            <Input required placeholder="ghcr.io/org/app" value={repository} onChange={e => setRepository(e.target.value)} />
          </Field>
          <Field label="Tag">
            <Input value={tag} onChange={e => setTag(e.target.value)} />
          </Field>
          {(active.registries ?? []).length === 0 && (
            <p className="text-xs text-muted-foreground">
              Need to pull from a private registry?{" "}
              <Link to="/settings" className="text-primary underline underline-offset-4">
                Connect a registry in Settings
              </Link>
              .
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPullOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={mutations.pull.isPending}>
              {mutations.pull.isPending && <Spinner size={14} />}
              Pull
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={open => !open && setRemoveTarget(null)}
        title="Remove Docker Image?"
        description={`This will permanently remove "${removeTarget?.repository}:${removeTarget?.tag}" from this host.`}
        confirmLabel="Remove image"
        loading={mutations.remove.isPending}
        onConfirm={() => {
          if (removeTarget) return handleRemove(removeTarget)
        }}
      />

      <ConfirmDialog open={pruneOpen} onOpenChange={setPruneOpen} title="Prune Unused Images?" description={`This will remove ${unusedCount} unused Docker ${unusedCount === 1 ? "image" : "images"} from this host to free disk space.`} confirmLabel="Prune images" loading={mutations.prune.isPending} onConfirm={handlePrune} />
    </>
  )
}
