import { z } from "zod"

export const schema = z.object({
  // Deployment
  NODE_ENV: z.enum(["development", "production"]).default("development"),
  CLIENT_URL: z.string().min(1).default("http://localhost:5173"),
  APPS_DIR: z.string().min(1).regex(/^\/[a-zA-Z0-9/_-]+$/).default("/srv/apps"),
})

type EnvType = z.infer<typeof schema>

class Env {
  private static instance: EnvType | null = null

  // Prevent instantiation
  private constructor() {}

  /**
   * Called once at backend startup.
   * Idempotent - subsequent calls are no-ops.
   */
  static initialize(config: unknown): void {
    if (Env.instance) return

    const result = schema.safeParse(config)
    if (!result.success) {
      const fields = result.error.flatten().fieldErrors
      const lines = Object.entries(fields).map(([k, v]) => `  • ${k}: ${v?.join(", ")}`).join("\n")
      throw new Error(`[trpc] Invalid configuration injected via initialize():\n${lines}`)
    }

    Env.instance = result.data
  }

  static get(): EnvType {
    if (!Env.instance) {
      // Fallback to process.env if available
      const parsed = schema.safeParse(process.env)
      if (parsed.success) {
        Env.instance = parsed.data
      } else {
        Env.instance = schema.parse({})
      }
    }
    return Env.instance
  }
}

export { Env }

/**
 * Lazy Proxy - safe to import at module scope.
 */
export const env = new Proxy({} as EnvType, {
  get(_, prop) { return Env.get()[prop as keyof EnvType] },
  has(_, prop) { return prop in Env.get() },
})
