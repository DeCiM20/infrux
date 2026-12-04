import { RedisManager } from "@infrux/redis"
import type { NextFunction, Request, Response } from "express"

interface RateLimitOptions {
  windowSeconds: number
  maxRequests: number
  keyPrefix: string
}

export function createRateLimiter(opts: RateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const client = RedisManager.client()
      const ip = req.ip || req.socket.remoteAddress || "unknown_ip"
      const key = `ratelimit:${opts.keyPrefix}:${ip}`

      const current = await client.incr(key)
      if (current === 1) await client.expire(key, opts.windowSeconds)

      res.setHeader("X-RateLimit-Limit", opts.maxRequests)
      res.setHeader("X-RateLimit-Remaining", Math.max(0, opts.maxRequests - current))

      if (current > opts.maxRequests) return res.status(429).json({ error: "Too many requests. Please slow down.", retryAfter: opts.windowSeconds })

      next()
    } catch (_err) {
      // In case of redis failure, allow request to avoid hard-blocking traffic
      next()
    }
  }
}
