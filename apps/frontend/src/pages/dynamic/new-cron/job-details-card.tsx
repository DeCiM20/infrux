import { Field } from "~/components/extra/field"
import { Select } from "~/components/extra/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import type { RouterOutputsClient } from "~/lib/trpc"
import { type CronFormErrors, type CronFormState, JOB_TYPES } from "./types"

type ContainerItem = RouterOutputsClient["containers"]["list"][number]
type ProjectItem = RouterOutputsClient["projects"]["list"][number]

interface JobDetailsCardProps {
  state: CronFormState
  errors: CronFormErrors
  containers: ContainerItem[]
  projects: ProjectItem[]
  effectiveContainer: string
  effectiveProject: string
  onChange: <K extends keyof CronFormState>(key: K, value: CronFormState[K]) => void
}

export function JobDetailsCard({ state, errors, containers, projects, effectiveContainer, effectiveProject, onChange }: JobDetailsCardProps) {

  const options = [{ id: "prune-dangling", key: "pruneDanglingImages" as const, label: "Dangling images", description: "Old untagged layers left after rebuilds (safe).", checked: state.pruneDanglingImages }, { id: "prune-unused", key: "pruneUnusedImages" as const, label: "All unused images (-a)", description: "Every image not used by any container.", checked: state.pruneUnusedImages }, { id: "prune-containers", key: "pruneStoppedContainers" as const, label: "Stopped containers", description: "Exited containers that are no longer running.", checked: state.pruneStoppedContainers }, { id: "prune-cache", key: "pruneBuildCache" as const, label: "Build cache", description: "Temporary Docker image build cache.", checked: state.pruneBuildCache }]

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="text-base">Job Details &amp; Command</CardTitle>
        <CardDescription>Give the job a clear name and choose what runs on each trigger.</CardDescription>
      </CardHeader>

      <CardContent className="grid gap-5">
        <Field label="Job name" required error={errors.name}>
          <Input className="max-w-md" value={state.name} onChange={e => onChange("name", e.target.value)} placeholder="e.g. Nightly Docker Cleanup" />
        </Field>

        <div className="space-y-2.5">
          <Label className="text-muted-foreground text-xs font-medium">Job type</Label>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {JOB_TYPES.map(item => {
              const Icon = item.icon
              const active = state.type === item.value
              return (
                <button key={item.value} type="button" onClick={() => onChange("type", item.value)} className={`flex flex-col items-start gap-1.5 rounded-lg border p-3.5 text-left transition-colors ${active ? "border-primary bg-primary/10 text-foreground" : "border-border bg-card/50 text-muted-foreground hover:bg-accent/50 hover:text-foreground"}`}>
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <Icon size={14} className={active ? "text-primary" : ""} />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-muted-foreground text-[11px] leading-tight">{item.hint}</span>
                </button>
              )
            })}
          </div>
        </div>

        {state.type === "docker-cleanup" && (
          <div className="bg-muted/20 space-y-2.5 rounded-lg border p-4">
            <Label className="text-muted-foreground text-xs font-medium">Cleanup targets</Label>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {options.map(opt => (
                <label key={opt.id} htmlFor={opt.id} className="bg-background/60 flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5 text-xs">
                  <Checkbox id={opt.id} checked={opt.checked} onCheckedChange={v => onChange(opt.key, Boolean(v))} className="mt-0.5" />
                  <span className="grid gap-0.5">
                    <span className="font-medium">{opt.label}</span>
                    <span className="text-muted-foreground text-[11px] leading-snug">{opt.description}</span>
                  </span>
                </label>
              ))}
            </div>
            {errors.cleanup && <p className="text-destructive text-xs">{errors.cleanup}</p>}
          </div>
        )}

        {state.type === "container-exec" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Container" required error={errors.containerName} hint={containers.length === 0 ? "No containers found" : undefined}>
              {containers.length > 0 ? <Select value={effectiveContainer} onChange={v => onChange("containerName", v)} options={containers.map(c => ({ value: c.name, label: `${c.name} (${c.status})` }))} className="w-full" /> : <Input value={state.containerName} onChange={e => onChange("containerName", e.target.value)} placeholder="container-name" />}
            </Field>
            <Field label="Command" required error={errors.command}>
              <Input value={state.command} onChange={e => onChange("command", e.target.value)} placeholder="php artisan schedule:run" className="font-mono text-xs" />
            </Field>
          </div>
        )}

        {state.type === "project-action" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Compose project" required error={errors.projectName} hint={projects.length === 0 ? "No projects found under appsDir" : undefined}>
              {projects.length > 0 ? <Select value={effectiveProject} onChange={v => onChange("projectName", v)} options={projects.map(p => ({ value: p.name, label: p.name }))} className="w-full" /> : <Input value={state.projectName} onChange={e => onChange("projectName", e.target.value)} placeholder="my-app" />}
            </Field>
            <Field label="Action">
              <Select
                value={state.projectAction}
                onChange={v => onChange("projectAction", v as "restart" | "pull-recreate")}
                options={[
                  { value: "pull-recreate", label: "Pull images & recreate (up -d)" },
                  { value: "restart", label: "Restart services" },
                ]}
                className="w-full"
              />
            </Field>
          </div>
        )}

        {state.type === "http" && (
          <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
            <Field label="Method">
              <Select value={state.httpMethod} onChange={v => onChange("httpMethod", v as "GET" | "POST")} options={["POST", "GET"]} className="w-full" />
            </Field>
            <Field label="URL" required error={errors.httpUrl}>
              <Input type="url" value={state.httpUrl} onChange={e => onChange("httpUrl", e.target.value)} placeholder="https://example.com/api/cron/tick" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Optional Header" hint="Sent via curl -H (optional)">
                <Input value={state.httpHeader} onChange={e => onChange("httpHeader", e.target.value)} placeholder="Authorization: Bearer your-secret" className="font-mono text-xs" />
              </Field>
            </div>
          </div>
        )}

        {state.type === "custom" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Shell command" required error={errors.command}>
              <Input value={state.command} onChange={e => onChange("command", e.target.value)} placeholder="journalctl --vacuum-time=7d" className="font-mono text-xs" />
            </Field>
            <Field label="Working directory" hint="Optional (defaults to user home)">
              <Input value={state.workdir} onChange={e => onChange("workdir", e.target.value)} placeholder="/srv/apps/my-app" className="font-mono text-xs" />
            </Field>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
