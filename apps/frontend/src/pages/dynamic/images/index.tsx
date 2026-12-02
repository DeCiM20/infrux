import { useState } from "react"
import { ArrowDownToLine, Boxes, HardDrive, Package, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Menu } from "~/components/extra/action-menu"
import { CopyButton } from "~/components/extra/copy-button"
import { Empty } from "~/components/extra/empty-state"
import { Field } from "~/components/extra/field"
import { Modal } from "~/components/extra/modal"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { SearchInput } from "~/components/extra/search-input"
import { Select } from "~/components/extra/select"
import { Badge } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table"

type ImageRecord = {
  id: string
  repository: string
  tag: string
  size: number
  used: boolean
  created: string
}

export default function Images() {
  const [images, setImages] = useState<ImageRecord[]>([])
  const operate = async (m: string, fn?: () => void) => {
    fn?.()
    toast.success(m)
  }

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState("All images")
  const [pull, setPull] = useState(false)
  const [image, setImage] = useState("")
  const [tag, setTag] = useState("latest")

  const visible = images.filter(
    (i) =>
      (filter === "All images" || (filter === "In use" ? i.used : !i.used)) &&
      (`${i.repository}:${i.tag}`.toLowerCase().includes(query.toLowerCase())),
  )

  const totalMb = images.reduce((sum, i) => sum + i.size, 0)
  const unusedCount = images.filter((i) => !i.used).length

  function handlePull(e: React.FormEvent) {
    e.preventDefault()
    if (!image.trim()) return
    const next: ImageRecord = {
      id: `sha256:${Math.random().toString(16).slice(2, 14)}`,
      repository: image.trim(),
      tag: tag.trim() || "latest",
      size: 0,
      used: false,
      created: "Just now",
    }
    operate(`Pulled ${next.repository}:${next.tag}`, () => {
      setImages((prev) => [next, ...prev])
      setPull(false)
      setImage("")
      setTag("latest")
    })
  }

  function pruneUnused() {
    operate(`Pruned ${unusedCount} unused images`, () =>
      setImages((prev) => prev.filter((i) => i.used)),
    )
  }

  return (
    <>
      <PageHeading title="Images" description="Manage Docker images cached on this host.">
        {unusedCount > 0 && (
          <Button variant="secondary" onClick={pruneUnused}>
            <Trash2 size={14} />
            Prune unused ({unusedCount})
          </Button>
        )}
        <Button variant="default" onClick={() => setPull(true)}>
          <ArrowDownToLine size={15} />
          Pull image
        </Button>
      </PageHeading>

      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Boxes size={14} />
          <strong className="text-foreground">{images.length}</strong> images
        </span>
        <span className="inline-flex items-center gap-1.5">
          <HardDrive size={14} />
          <strong className="text-foreground">{totalMb} MB</strong> total size
        </span>
      </div>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search images..."
            className="w-full max-w-xs"
          />
          <Select
            value={filter}
            onChange={setFilter}
            options={["All images", "In use", "Unused"]}
            className="w-36"
          />
        </div>

        {visible.length === 0 ? (
          <Empty
            icon={<Package size={18} />}
            title="No images found"
            description="Pull a Docker image or adjust your search filter."
            action={
              <Button variant="default" onClick={() => setPull(true)}>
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
              {visible.map((img) => (
                <TableRow key={img.id}>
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
                    <Badge tone={img.used ? "green" : "neutral"}>
                      {img.used ? "In use" : "Unused"}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{img.size} MB</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{img.created}</TableCell>
                  <TableCell>
                    <Menu
                      items={[
                        {
                          label: "Remove image",
                          icon: <Trash2 size={14} />,
                          danger: true,
                          disabled: img.used,
                          onClick: () =>
                            operate(`Removed ${img.repository}:${img.tag}`, () =>
                              setImages((prev) => prev.filter((x) => x.id !== img.id)),
                            ),
                        },
                      ]}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Modal open={pull} onOpenChange={setPull} title="Pull Docker image">
        <form onSubmit={handlePull} className="grid gap-4">
          <Field label="Repository">
            <Input
              required
              placeholder="ghcr.io/org/app"
              value={image}
              onChange={(e) => setImage(e.target.value)}
            />
          </Field>
          <Field label="Tag">
            <Input value={tag} onChange={(e) => setTag(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setPull(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default">
              Pull
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
