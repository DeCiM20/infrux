import type { AppRouter, RouterOutputs } from "@infrux/trpc/api"
import { type CreateTRPCReact, createTRPCReact } from "@trpc/react-query"

export const api: CreateTRPCReact<AppRouter, unknown> = createTRPCReact<AppRouter>()

export type RouterOutputsClient = RouterOutputs
