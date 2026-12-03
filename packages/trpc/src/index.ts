import type { inferRouterOutputs } from "@trpc/server"

import appRouter from "./routers/index.js"

export { appRouter }

export type AppRouter = typeof appRouter
export type RouterOutputs = inferRouterOutputs<AppRouter>

export { Env } from "./env.js"
export { ssh } from "./services/ssh.js"
export type { AppServices } from "./services.js"
export type { BaseContext, Context } from "./trpc.js"

export * from "./utils/guard.js"
