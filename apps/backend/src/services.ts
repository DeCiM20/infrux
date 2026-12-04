import { RedisManager } from "@infrux/redis"
import type { AppServices as AppServicesType } from "@infrux/trpc/api"

export const AppServices: AppServicesType = { redis: RedisManager.client() }
