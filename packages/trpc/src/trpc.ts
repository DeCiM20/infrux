import { initTRPC } from "@trpc/server"
import superjson from "superjson"
import type { AppServices } from "./services.js"

export type BaseContext = { query?: Record<string, string | string[] | undefined> }

export type Context = BaseContext & { services: AppServices }

const t = initTRPC.context<Context>().create({ transformer: superjson })

export const router = t.router
export const procedure = t.procedure

