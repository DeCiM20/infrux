import { FileCode2, Terminal } from "lucide-react"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { CountPill } from "~/components/extra/count-pill"
import { Spinner } from "~/components/extra/spinner"
import { Status } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { api } from "~/lib/trpc"
import { ProjectAutoDeployTab } from "./project-auto-deploy-tab"
import { ProjectEnvTab } from "./project-env-tab"

export function ProjectExpanded({ cid, name, onOpenFile }: { cid: string; name: string; onOpenFile: (filePath: string) => void }) {
  const navigate = useNavigate()
  const [tab, setTab] = useState("services")

  const { data: services, isLoading: isServicesLoading, isError: isServicesError, error: servicesError } = api.projects.services.useQuery({ cid, project: name }, { retry: false })

  const { data: files, isLoading: isFilesLoading, isError: isFilesError, error: filesError } = api.projects.files.useQuery({ cid, project: name }, { enabled: tab === "files" || tab === "environment", retry: false })

  return (
    <Tabs value={tab} onValueChange={setTab} className="w-full">
      <TabsList>
        <TabsTrigger value="services">
          Services
          {services && <CountPill value={services.length} />}
        </TabsTrigger>
        <TabsTrigger value="environment">Environment</TabsTrigger>
        <TabsTrigger value="auto-deploy">Auto Deploy</TabsTrigger>
        <TabsTrigger value="files">
          Files
          {files && <CountPill value={files.length} />}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="services" className="pt-3">
        {isServicesLoading ? (
          <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
            <Spinner size={14} />
            Loading services...
          </div>
        ) : isServicesError || !services ? (
          <p className="py-2 text-xs text-destructive">{servicesError?.message ?? "Failed to load services"}</p>
        ) : services.length === 0 ? (
          <p className="text-xs text-muted-foreground">No Compose services running or created yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service</TableHead>
                <TableHead>Image</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Ports</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {services.map(s => (
                <TableRow key={s.name || s.service}>
                  <TableCell className="font-medium">{s.service}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{s.image}</TableCell>
                  <TableCell>
                    <Status status={s.status} />
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{s.ports}</TableCell>
                  <TableCell>
                    <Button size="icon-xs" variant="ghost" aria-label={`View logs for ${s.name}`} onClick={() => navigate(`/logs?container=${encodeURIComponent(s.name || s.service)}`)}>
                      <Terminal size={13} />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TabsContent>

      <TabsContent value="environment" className="pt-3">
        <ProjectEnvTab cid={cid} project={name} files={files} />
      </TabsContent>

      <TabsContent value="auto-deploy" className="pt-3">
        <ProjectAutoDeployTab cid={cid} project={name} />
      </TabsContent>

      <TabsContent value="files" className="pt-3">
        {isFilesLoading ? (
          <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
            <Spinner size={14} />
            Loading files...
          </div>
        ) : isFilesError || !files ? (
          <p className="py-2 text-xs text-destructive">{filesError?.message ?? "Failed to load files"}</p>
        ) : files.length === 0 ? (
          <p className="text-xs text-muted-foreground">No files found in this directory.</p>
        ) : (
          <div className="grid gap-1.5 sm:grid-cols-2">
            {files.map(filePath => (
              <button key={filePath} type="button" onClick={() => onOpenFile(filePath)} className="flex items-center gap-2 rounded-md border px-3 py-2 text-left font-mono text-xs transition-colors hover:bg-muted">
                <FileCode2 size={14} className="shrink-0 text-primary" />
                <span className="truncate">{filePath}</span>
              </button>
            ))}
          </div>
        )}
      </TabsContent>
    </Tabs>
  )
}
