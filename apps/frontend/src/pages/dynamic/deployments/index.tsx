import { useState } from "react"
import { CheckCircle2, Clock3, History, Rocket, RotateCcw, XCircle } from "lucide-react"
import { toast } from "sonner"
import { Empty } from "~/components/extra/empty-state"
import { Field } from "~/components/extra/field"
import { Modal } from "~/components/extra/modal"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { SearchInput } from "~/components/extra/search-input"
import { Select } from "~/components/extra/select"
import { Spinner } from "~/components/extra/spinner"
import { Badge, Status } from "~/components/extra/status-badge"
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

type Deployment = {
  id: string
  project: string
  version: string
  previous: string
  status: "Success" | "Failed" | "In progress"
  time: string
  duration: string
  trigger: string
}

export default function Deployments() {
  const [deployments, setDeployments] = useState<Deployment[]>([])
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState("All statuses")
  const [create, setCreate] = useState(false)
  const [project, setProject] = useState("")
  const [version, setVersion] = useState("v1.0.0")
  const [detailId, setDetailId] = useState<string | null>(null)

  const detail = deployments.find((d) => d.id === detailId)
  const visible = deployments.filter(
    (d) =>
      (filter === "All statuses" || d.status === filter) &&
      (`${d.project} ${d.version}`.toLowerCase().includes(query.toLowerCase())),
  )

  function handleDeploy(e: React.FormEvent) {
    e.preventDefault()
    if (!project.trim()) return
    const next: Deployment = {
      id: Math.random().toString(16).slice(2, 10),
      project: project.trim(),
      version: version.trim() || "latest",
      previous: "—",
      status: "Success",
      time: "Just now",
      duration: "0s",
      trigger: "Manual",
    }
    setDeployments((prev) => [next, ...prev])
    setCreate(false)
    setProject("")
    toast.success(`Triggered deployment for ${next.project}`)
  }

  return (
    <>
      <PageHeading
        title="Deployments"
        description="Trigger and track Compose deployments on this server."
      >
        <Button variant="default" onClick={() => setCreate(true)}>
          <Rocket size={15} />
          New deployment
        </Button>
      </PageHeading>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search deployments..."
            className="w-full max-w-xs"
          />
          <Select
            value={filter}
            onChange={setFilter}
            options={["All statuses", "Success", "In progress", "Failed"]}
            className="w-40"
          />
        </div>

        {visible.length === 0 ? (
          <Empty
            icon={<History size={18} />}
            title="No deployments yet"
            description="Trigger a project deployment to see release history and rollbacks."
            action={
              <Button variant="default" onClick={() => setCreate(true)}>
                <Rocket size={14} />
                New deployment
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10" />
                <TableHead>Project</TableHead>
                <TableHead>Version</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Trigger</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Time</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((d) => (
                <TableRow
                  key={d.id}
                  className="cursor-pointer"
                  onClick={() => setDetailId(d.id)}
                >
                  <TableCell>
                    {d.status === "Success" ? (
                      <CheckCircle2 size={15} className="text-primary" />
                    ) : d.status === "Failed" ? (
                      <XCircle size={15} className="text-destructive" />
                    ) : (
                      <Spinner size={14} />
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{d.project}</TableCell>
                  <TableCell>
                    <Badge>{d.version}</Badge>
                  </TableCell>
                  <TableCell>
                    <Status status={d.status} />
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{d.trigger}</TableCell>
                  <TableCell className="font-mono text-xs">{d.duration}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Clock3 size={12} />
                      {d.time}
                    </span>
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => toast.info(`Rollback queued for ${d.project}`)}
                    >
                      <RotateCcw size={13} />
                      Rollback
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Modal
        open={Boolean(detail)}
        onOpenChange={(open) => !open && setDetailId(null)}
        title={detail ? `${detail.project} · ${detail.version}` : "Deployment"}
      >
        {detail && (
          <div className="grid gap-3 text-xs">
            <div className="flex justify-between border-b pb-2">
              <span className="text-muted-foreground">Status</span>
              <Status status={detail.status} />
            </div>
            <div className="flex justify-between border-b pb-2">
              <span className="text-muted-foreground">Trigger</span>
              <span>{detail.trigger}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Duration</span>
              <span className="font-mono">{detail.duration}</span>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={create} onOpenChange={setCreate} title="Trigger deployment">
        <form onSubmit={handleDeploy} className="grid gap-4">
          <Field label="Project name">
            <Input
              required
              placeholder="acme-platform"
              value={project}
              onChange={(e) => setProject(e.target.value)}
            />
          </Field>
          <Field label="Version / tag">
            <Input value={version} onChange={(e) => setVersion(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCreate(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default">
              Deploy
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
