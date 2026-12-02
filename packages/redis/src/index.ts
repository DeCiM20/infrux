import { Redis } from "ioredis"
import { env } from "./env.js"
import { guard } from "./utils/guard.js"

export type RedisClient = Redis

export class RedisManager {
  private static instance: Redis | null = null

  private constructor() {
    throw new Error("RedisManager cannot be instantiated")
  }

  private static createClient(): Redis {
    const client = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null, retryStrategy: times => Math.min(times * 50, 2000) })

    const production = env.NODE_ENV === "production" || env.NODE_ENV === "staging"

    client.on("connect", () => !production && console.log("✅ [Redis] Connected"))
    client.on("ready", () => !production && console.log("✅ [Redis] Ready"))
    client.on("error", err => console.error("❌ [Redis]", err))
    client.on("close", () => console.warn("⚠️ [Redis] Connection closed"))
    client.on("reconnecting", () => console.warn("🔄 [Redis] Reconnecting"))

    return client
  }

  public static client(): Redis {
    if (!RedisManager.instance) RedisManager.instance = RedisManager.createClient()
    return RedisManager.instance
  }

  public static async connect(): Promise<void> {
    const client = RedisManager.client()
    if (client.status === "ready") return
    await client.ping()
  }

  public static async disconnect(): Promise<void> {
    if (!RedisManager.instance) return
    await RedisManager.instance.quit()
    RedisManager.instance = null
  }

  public static async healthCheck(): Promise<boolean> {
    const [result, error] = await guard(() => RedisManager.client().ping())
    if (error) return false
    return result === "PONG"
  }
}


export { Env } from "./env.js"
export { acquireLock, buildKey, deleteEphemeralKey, getEphemeralJson, releaseLock, setEphemeralJson, type RedisNamespace } from "./helpers.js"
