import type { AppServices, Context } from "@servix/trpc/api"
import type { CreateExpressContextOptions } from "@trpc/server/adapters/express"

type Query = Record<string, string | string[] | undefined>

export async function createContext(opts: CreateExpressContextOptions, services: AppServices): Promise<Context> {
  const query = opts.req.query as Query
  return { query, services }
}
