import { RedisManager } from "./index.js"

const ROOT_PREFIX = "infrux"

export type RedisNamespace = "metrics" | "docker" | "ssh" | "deploy" | "registry" | "lock"

export function buildKey(namespace: RedisNamespace, key: string): string {
  return `${ROOT_PREFIX}:${namespace}:${key}`
}

export async function setEphemeralJson<T>(namespace: RedisNamespace, key: string, value: T, ttlSeconds: number): Promise<void> {
  const fullKey = buildKey(namespace, key)
  await RedisManager.client().set(fullKey, JSON.stringify(value), "EX", ttlSeconds)
}

export async function getEphemeralJson<T>(namespace: RedisNamespace, key: string): Promise<T | null> {
  const fullKey = buildKey(namespace, key)
  const raw = await RedisManager.client().get(fullKey)
  if (!raw) return null
  return JSON.parse(raw) as T
}

export async function deleteEphemeralKey(namespace: RedisNamespace, key: string): Promise<void> {
  await RedisManager.client().del(buildKey(namespace, key))
}

export async function acquireLock(key: string, token: string, ttlSeconds = 300): Promise<boolean> {
  const fullKey = buildKey("lock", key)
  const result = await RedisManager.client().set(fullKey, token, "EX", ttlSeconds, "NX")
  return result === "OK"
}

export async function releaseLock(key: string, token: string): Promise<boolean> {
  const fullKey = buildKey("lock", key)
  const script = `
    if redis.call("get", KEYS[1]) == ARGV[1] then
      return redis.call("del", KEYS[1])
    else
      return 0
    end
  `
  const deleted = await RedisManager.client().eval(script, 1, fullKey, token)
  return deleted === 1
}
