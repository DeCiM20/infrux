import { RedisManager } from "@servix/redis"
import type { AppServices as AppServicesType } from "@servix/trpc/api"

export const AppServices: AppServicesType = { redis: RedisManager.client() }
