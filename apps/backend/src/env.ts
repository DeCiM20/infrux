import fs from "node:fs"
import path from "node:path"
import dotenvx from "@dotenvx/dotenvx"
import { z } from "zod"

const schema = z.object({
  // Deployment Environment
  NODE_ENV: z.enum(["development", "production", "staging"]).default("development"),
  PORT: z.coerce.number().default(7420),

  // Application URLs
  CLIENT_URL: z.url().default("http://localhost:7420"),

  // Infrastructure (Filesystem Storage, Remote Apps Dir & Redis)
  DATA_DIR: z.string().min(1).default("./data"),
  APPS_DIR: z.string().min(1).regex(/^\/[a-zA-Z0-9/_-]+$/).default("/srv/apps"),
  REDIS_URL: z.string().min(1),
})

export type ServerEnvType = z.infer<typeof schema>

class ServerEnv {
  private cached: ServerEnvType | null = null
  private loaded = false

  private resolve() {
    // In production, we typically expect environment variables to be injected by the orchestrator (Docker/K8s)
    // On live servers (production & staging), env vars are injected by the orchestrator (Docker/K8s)
    if ((process.env.NODE_ENV === "production" || process.env.NODE_ENV === "staging") && !process.env.SERVIX_SERVER_ENV_FILE) return null

    const configured = process.env.SERVIX_SERVER_ENV_FILE
    const cwd = process.cwd()

    const candidates = [configured, path.resolve(cwd, ".env.local"), path.resolve(cwd, ".env"), path.resolve(cwd, "apps/backend/.env.local"), path.resolve(cwd, "apps/backend/.env")].filter((v): v is string => !!v)
    return candidates.find(candidate => fs.existsSync(candidate))
  }

  load(): ServerEnvType {
    if (this.loaded && this.cached) return this.cached

    const envFile = this.resolve()
    if (envFile) {
      console.log(`[ServerEnv] Loading environment from: ${envFile}`)
      dotenvx.config({ path: envFile, quiet: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "staging" })
    }

    const result = schema.safeParse(process.env)

    if (!result.success) {
      const { fieldErrors } = result.error.flatten()
      console.error("\x1b[31m❌ [ServerEnv] Invalid environment variables:\x1b[0m")
      for (const [field, errors] of Object.entries(fieldErrors)) console.error(`  \x1b[33m• ${field}\x1b[0;2m: ${errors?.join(", ")}\x1b[0m`)
      process.exit(1)
    }

    this.cached = result.data
    this.loaded = true
    return this.cached
  }

  get(): ServerEnvType {
    if (!this.cached) return this.load()
    return this.cached
  }
}

const instance = new ServerEnv()
export const env = instance.get()
