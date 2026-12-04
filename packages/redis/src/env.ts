import { z } from "zod"

export const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "staging"]).default("development"),
  REDIS_URL: z.string().min(1),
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
      throw new Error(`[db] Invalid configuration injected via initialize():\n${lines}`)
    }

    Env.instance = result.data
  }

  static get(): EnvType {
    if (!Env.instance) throw new Error("[db] Configuration not initialized. Call DbEnv.initialize() before importing @infrux/db clients.")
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