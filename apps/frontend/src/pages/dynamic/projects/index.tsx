import { useState } from "react"
import {
  ChevronDown,
  ChevronRight,
  FolderClosed,
  Play,
  Plus,
  Rocket,
  RotateCw,
  Square,
  Terminal,
  Trash2,
} from "lucide-react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Menu } from "~/components/extra/action-menu"
import { Empty } from "~/components/extra/empty-state"
import { Field } from "~/components/extra/field"
import { ContainerIcon } from "~/components/extra/icons"
import { Modal } from "~/components/extra/modal"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { SearchInput } from "~/components/extra/search-input"
import { Status } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Card, CardContent, CardHeader } from "~/components/ui/card"
import { Input } from "~/components/ui/input"

type Project = {
  name: string
  slug: string
  directory: string
  file: string
  services: number
  status: "Running" | "Stopped"
  updated: string
}

export default function Projects() {
  const navigate = useNavigate()
  const [projects, setProjects] = useState<Project[]>([])
  const operate = async (m: string, fn?: () => void) => {
    fn?.()
    toast.success(m)
  }

  const [query, setQuery] = useState("")
  const [expanded, setExpanded] = useState<string[]>([])
  const [register, setRegister] = useState(false)
  const [name, setName] = useState("")
  const [directory, setDirectory] = useState("")
  const [file, setFile] = useState("docker-compose.yml")

  const visible = projects.filter((p) =>
    `${p.name} ${p.directory}`.toLowerCase().includes(query.toLowerCase()),
  )

  function toggleExpand(slug: string) {
    setExpanded((prev) =>
      prev.includes(slug) ? prev.filter((x) => x !== slug) : [...prev, slug],
    )
  }

  function projectAction(project: Project, action: "Start" | "Stop" | "Restart" | "Remove") {
    if (action === "Remove") {
      operate(`Removed ${project.name}`, () =>
        setProjects((prev) => prev.filter((p) => p.slug !== project.slug)),
      )
      return
    }
    const nextStatus = action === "Stop" ? "Stopped" : "Running"
    operate(`${action}ed ${project.name}`, () =>
      setProjects((prev) =>
        prev.map((p) =>
          p.slug === project.slug
            ? { ...p, status: nextStatus, updated: "Just now" }
            : p,
        ),
      ),
    )
  }

  function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || !directory.trim()) return
    const next: Project = {
      name: name.trim(),
      slug: name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      directory: directory.trim(),
      file: file.trim() || "docker-compose.yml",
      services: 0,
      status: "Stopped",
      updated: "Just now",
    }
    operate(`Registered ${next.name}`, () => {
      setProjects((prev) => [next, ...prev])
      setRegister(false)
      setName("")
      setDirectory("")
      setFile("docker-compose.yml")
    })
  }

  return (
    <>
      <PageHeading
        title="Projects"
        description="Manage Docker Compose stacks registered on this server."
      >
        <Button variant="default" onClick={() => setRegister(true)}>
          <Plus size={15} />
          Register project
        </Button>
      </PageHeading>

      <Panel>
        <div className="pb-4">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search projects..."
            className="w-full max-w-xs"
          />
        </div>

        {visible.length === 0 ? (
          <Empty
            icon={<FolderClosed size={18} />}
            title="No Compose projects registered"
            description="Register a Docker Compose project directory to manage its lifecycle."
            action={
              <Button variant="default" onClick={() => setRegister(true)}>
                <Plus size={14} />
                Register project
              </Button>
            }
          />
        ) : (
          <div className="grid gap-3">
            {visible.map((p) => {
              const isOpen = expanded.includes(p.slug)
              return (
                <Card key={p.slug} className="py-0">
                  <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 py-4">
                    <button
                      type="button"
                      className="flex items-center gap-3 text-left"
                      onClick={() => toggleExpand(p.slug)}
                    >
                      {isOpen ? (
                        <ChevronDown size={16} className="text-muted-foreground" />
                      ) : (
                        <ChevronRight size={16} className="text-muted-foreground" />
                      )}
                      <ContainerIcon />
                      <div>
                        <div className="flex items-center gap-2 text-sm font-medium">
                          <span>{p.name}</span>
                          <Status status={p.status} />
                        </div>
                        <div className="font-mono text-xs text-muted-foreground">
                          {p.directory}/{p.file}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {p.services} services · {p.updated}
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate("/deployments")}
                      >
                        <Rocket size={13} />
                        Deploy
                      </Button>
                      <Menu
                        items={[
                          {
                            label: p.status === "Running" ? "Stop" : "Start",
                            icon: p.status === "Running" ? <Square size={14} /> : <Play size={14} />,
                            onClick: () =>
                              projectAction(p, p.status === "Running" ? "Stop" : "Start"),
                          },
                          {
                            label: "Restart",
                            icon: <RotateCw size={14} />,
                            onClick: () => projectAction(p, "Restart"),
                          },
                          {
                            label: "Logs",
                            icon: <Terminal size={14} />,
                            onClick: () =>
                              navigate(`/logs?container=${encodeURIComponent(p.name)}`),
                          },
                          {
                            label: "Unregister",
                            icon: <Trash2 size={14} />,
                            danger: true,
                            separator: true,
                            onClick: () => projectAction(p, "Remove"),
                          },
                        ]}
                      />
                    </div>
                  </CardHeader>
                  {isOpen && (
                    <CardContent className="border-t py-3 text-xs text-muted-foreground">
                      Connect the Docker Compose inspect endpoint to list services for {p.name}.
                    </CardContent>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </Panel>

      <Modal open={register} onOpenChange={setRegister} title="Register Compose project">
        <form onSubmit={handleRegister} className="grid gap-4">
          <Field label="Project name">
            <Input
              required
              placeholder="acme-platform"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label="Directory path on server">
            <Input
              required
              className="font-mono text-xs"
              placeholder="/opt/acme"
              value={directory}
              onChange={(e) => setDirectory(e.target.value)}
            />
          </Field>
          <Field label="Compose file">
            <Input
              className="font-mono text-xs"
              value={file}
              onChange={(e) => setFile(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRegister(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="default">
              Register
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
