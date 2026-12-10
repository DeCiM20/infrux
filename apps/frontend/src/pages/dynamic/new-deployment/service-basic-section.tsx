import { Link } from "react-router-dom"
import { Field } from "~/components/extra/field"
import { Select } from "~/components/extra/select"
import { Input } from "~/components/ui/input"
import type { ImageSource, RestartPolicy, ServiceConfig } from "./types"
import type { ServiceValidationErrors } from "./validation"

const RESTART_OPTIONS: { value: RestartPolicy; label: string }[] = [{ value: "unless-stopped", label: "unless-stopped" }, { value: "always", label: "always" }, { value: "on-failure", label: "on-failure" }, { value: "no", label: "no" }]

const SOURCE_OPTIONS: { value: ImageSource; label: string }[] = [{ value: "registry", label: "Pull image from registry" }, { value: "build", label: "Build from Dockerfile" }]

export function ServiceBasicSection({ service, configuredRegistries, errors, onUpdate }: { service: ServiceConfig; configuredRegistries: string[]; errors: ServiceValidationErrors; onUpdate: <K extends keyof ServiceConfig>(key: K, value: ServiceConfig[K]) => void }) {
  const isReplicated = service.replication.enabled && service.replication.replicas > 1

  return (
    <div className="grid gap-5">
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Field required label="Service identifier" hint="Compose service key (e.g. backend, frontend)." error={errors.identifier}>
          <Input className="font-mono text-xs" placeholder="backend" value={service.identifier} onChange={e => onUpdate("identifier", e.target.value)} />
        </Field>
        <Field label="Container name" hint={isReplicated ? "Disabled when replicas > 1 (Docker Compose requirement)." : "Optional; defaults to Compose's generated name if blank."} error={errors.containerName}>
          <Input disabled={isReplicated} className="font-mono text-xs" placeholder={isReplicated ? "Auto-generated per replica" : "infrux-backend"} value={isReplicated ? "" : service.containerName} onChange={e => onUpdate("containerName", e.target.value)} />
        </Field>
      </div>

      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Field required label="Image source">
          <Select className="w-full" label="Image source" value={service.source} onChange={val => onUpdate("source", val as ImageSource)} options={SOURCE_OPTIONS} />
        </Field>
        <Field required label="Restart policy">
          <Select className="w-full" label="Restart policy" value={service.restart} onChange={val => onUpdate("restart", val as RestartPolicy)} options={RESTART_OPTIONS} />
        </Field>
      </div>

      {service.source === "build" && (
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field required label="Build context" error={errors.buildContext}>
            <Input className="font-mono text-xs" placeholder="." value={service.buildContext} onChange={e => onUpdate("buildContext", e.target.value)} />
          </Field>
          <Field required label="Dockerfile path" error={errors.dockerfile}>
            <Input className="font-mono text-xs" placeholder="apps/backend/Dockerfile" value={service.dockerfile} onChange={e => onUpdate("dockerfile", e.target.value)} />
          </Field>
        </div>
      )}

      <div className="grid items-start gap-4 sm:grid-cols-3">
        <Field label="Registry host" hint={configuredRegistries.length > 0 ? `Configured: ${configuredRegistries.join(", ")}` : undefined}>
          <Input className="font-mono text-xs" placeholder="ghcr.io" value={service.registryUrl} onChange={e => onUpdate("registryUrl", e.target.value)} />
          {configuredRegistries.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Optional base URL.{" "}
              <Link to="/settings" className="text-primary underline underline-offset-4">
                Connect a registry
              </Link>
            </p>
          )}
        </Field>
        <Field required label="Image path" error={errors.imagePath}>
          <Input className="font-mono text-xs" placeholder="org/app" value={service.imagePath} onChange={e => onUpdate("imagePath", e.target.value)} />
        </Field>
        <Field required label="Tag" error={errors.tag}>
          <Input className="font-mono text-xs" placeholder="latest" value={service.tag} onChange={e => onUpdate("tag", e.target.value)} />
        </Field>
      </div>
    </div>
  )
}
