import { Field } from "~/components/extra/field"
import { Input } from "~/components/ui/input"
import { EnvEditor } from "./env-editor"
import type { ServiceConfig } from "./types"
import type { ServiceValidationErrors } from "./validation"

export function ServiceEnvSection({ service, errors, onUpdate }: { service: ServiceConfig; errors: ServiceValidationErrors; onUpdate: <K extends keyof ServiceConfig>(key: K, value: ServiceConfig[K]) => void }) {
  return (
    <div className="grid gap-5">
      <Field required={service.envVars.length > 0} label="Env file" hint="File referenced in env_file (e.g. .env.production)." error={errors.envFile}>
        <Input className="max-w-sm font-mono text-xs" placeholder=".env.production" value={service.envFile} onChange={e => onUpdate("envFile", e.target.value)} />
      </Field>

      <EnvEditor envFile={service.envFile} envVars={service.envVars} errors={errors} onChange={next => onUpdate("envVars", next)} />
    </div>
  )
}
