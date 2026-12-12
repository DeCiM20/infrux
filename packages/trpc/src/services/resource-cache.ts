import { deleteEphemeralKey, getEphemeralJson, type RedisNamespace, setEphemeralJson } from "@infrux/redis"
import { type SshExecOptions, type SshExecResult, ssh } from "./ssh.js"

export type CachedResourceName = "containers" | "images" | "projects" | "networks" | "cron" | "firewall" | "processes" | "ports" | "registry" | "metrics"

interface ResourceDescriptor {
  namespace: RedisNamespace
  suffix: string
  defaultTtlSeconds: number
}

const RESOURCE_DESCRIPTORS: Record<CachedResourceName, ResourceDescriptor> = {
  containers: { namespace: "docker", suffix: "containers", defaultTtlSeconds: 15 },
  images: { namespace: "docker", suffix: "images", defaultTtlSeconds: 300 },
  projects: { namespace: "docker", suffix: "projects", defaultTtlSeconds: 30 },
  networks: { namespace: "docker", suffix: "networks", defaultTtlSeconds: 120 },
  cron: { namespace: "docker", suffix: "cron", defaultTtlSeconds: 15 },
  firewall: { namespace: "docker", suffix: "firewall", defaultTtlSeconds: 15 },
  processes: { namespace: "metrics", suffix: "processes", defaultTtlSeconds: 10 },
  ports: { namespace: "metrics", suffix: "ports", defaultTtlSeconds: 10 },
  registry: { namespace: "registry", suffix: "status", defaultTtlSeconds: 60 },
  metrics: { namespace: "metrics", suffix: "latest", defaultTtlSeconds: 300 },
}

export interface GetOrFetchOptions<T> {
  namespace: RedisNamespace
  key: string
  ttlSeconds: number
  force?: boolean
  shouldCache?: (value: T) => boolean
  fetch: () => Promise<T>
}

export interface GetOrFetchSshOptions<T> {
  cid: string
  namespace: RedisNamespace
  key: string
  ttlSeconds: number
  command: string
  force?: boolean
  sshOptions?: SshExecOptions
  shouldCache?: (value: T) => boolean
  parse: (res: SshExecResult) => T | Promise<T>
}

export interface FetchResourceCustomOptions<T> {
  cid: string
  resource: CachedResourceName
  ttlSeconds?: number
  force?: boolean
  shouldCache?: (value: T) => boolean
  fetch: () => Promise<T>
}

export interface FetchResourceSshOptions<T> {
  cid: string
  resource: CachedResourceName
  ttlSeconds?: number
  force?: boolean
  shouldCache?: (value: T) => boolean
  command: string
  sshOptions?: SshExecOptions
  parse: (res: SshExecResult) => T | Promise<T>
}

export type FetchResourceOptions<T> = FetchResourceCustomOptions<T> | FetchResourceSshOptions<T>

/**
 * Centralized Redis-backed cache for server resources (containers, images, projects, etc.).
 * Checks Redis first and falls back to SSH/custom fetchers with in-flight request coalescing.
 */
export class ResourceCache {
  private readonly inFlight = new Map<string, Promise<unknown>>()

  private resolveResourceKey(cid: string, resource: CachedResourceName): { namespace: RedisNamespace; key: string; defaultTtlSeconds: number } {
    const desc = RESOURCE_DESCRIPTORS[resource]
    return { namespace: desc.namespace, key: `${cid}:${desc.suffix}`, defaultTtlSeconds: desc.defaultTtlSeconds }
  }

  /** Read a cached JSON resource from Redis, or null if missing. */
  public async get<T>(namespace: RedisNamespace, key: string): Promise<T | null> {
    return getEphemeralJson<T>(namespace, key)
  }

  /** Store a JSON resource in Redis with a TTL in seconds. */
  public async set<T>(namespace: RedisNamespace, key: string, value: T, ttlSeconds: number): Promise<void> {
    await setEphemeralJson<T>(namespace, key, value, ttlSeconds)
  }

  /** Delete one or more cached keys from Redis within a namespace. */
  public async invalidate(namespace: RedisNamespace, ...keys: string[]): Promise<void> {
    if (keys.length === 0) return
    await Promise.all(keys.map(k => deleteEphemeralKey(namespace, k)))
  }

  /** Read a named connection resource from Redis, or null if missing. */
  public async getResource<T>(cid: string, resource: CachedResourceName): Promise<T | null> {
    const { namespace, key } = this.resolveResourceKey(cid, resource)
    return this.get<T>(namespace, key)
  }

  /** Write a named connection resource to Redis. */
  public async setResource<T>(cid: string, resource: CachedResourceName, value: T, ttlSeconds?: number): Promise<void> {
    const { namespace, key, defaultTtlSeconds } = this.resolveResourceKey(cid, resource)
    await this.set<T>(namespace, key, value, ttlSeconds ?? defaultTtlSeconds)
  }

  /** Invalidate one or more named connection resources in Redis. */
  public async invalidateResource(cid: string, ...resources: CachedResourceName[]): Promise<void> {
    if (resources.length === 0) return
    await Promise.all(
      resources.map(resource => {
        const { namespace, key } = this.resolveResourceKey(cid, resource)
        return deleteEphemeralKey(namespace, key)
      }),
    )
  }

  /**
   * Return the cached value from Redis if present (unless `force` is true),
   * otherwise execute `fetch()`, cache the result, and coalesce concurrent misses.
   */
  public async getOrFetch<T>(options: GetOrFetchOptions<T>): Promise<T> {
    const { namespace, key, ttlSeconds, force = false, shouldCache, fetch } = options

    if (!force) {
      const cached = await this.get<T>(namespace, key)
      if (cached !== null) return cached
    }

    const flightKey = `${namespace}:${key}`
    if (!force) {
      const pending = this.inFlight.get(flightKey) as Promise<T> | undefined
      if (pending) return pending
    }

    const task = (async () => {
      const value = await fetch()
      if (shouldCache ? shouldCache(value) : true) await this.set(namespace, key, value, ttlSeconds)
      return value
    })()

    if (!force) this.inFlight.set(flightKey, task)

    try {
      return await task
    } finally {
      if (!force && this.inFlight.get(flightKey) === task) this.inFlight.delete(flightKey)
    }
  }

  /**
   * Return the cached value from Redis if present (unless `force` is true),
   * otherwise execute the SSH command, parse the output, and cache the result.
   */
  public async getOrFetchSsh<T>(options: GetOrFetchSshOptions<T>): Promise<T> {
    return this.getOrFetch<T>({
      namespace: options.namespace,
      key: options.key,
      ttlSeconds: options.ttlSeconds,
      force: options.force,
      shouldCache: options.shouldCache,
      fetch: async () => {
        const res = await ssh.exec(options.cid, options.command, options.sshOptions)
        return options.parse(res)
      },
    })
  }

  /**
   * Fetch a named connection resource using its configured namespace and default TTL.
   * Supports either a custom `fetch` callback or an SSH `command` + `parse` pair.
   */
  public async fetchResource<T>(options: FetchResourceOptions<T>): Promise<T> {
    const { namespace, key, defaultTtlSeconds } = this.resolveResourceKey(options.cid, options.resource)
    const ttlSeconds = options.ttlSeconds ?? defaultTtlSeconds

    if ("fetch" in options) return this.getOrFetch<T>({ namespace, key, ttlSeconds, force: options.force, shouldCache: options.shouldCache, fetch: options.fetch })
    return this.getOrFetchSsh<T>({ cid: options.cid, namespace, key, ttlSeconds, command: options.command, force: options.force, sshOptions: options.sshOptions, shouldCache: options.shouldCache, parse: options.parse })
  }
}

export const resourceCache = new ResourceCache()
