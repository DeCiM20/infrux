/**
 * Bootstrap: Environment Injection
 *
 * This module MUST be the first import in apps/backend/src/index.ts.
 *
 * It loads the master validated ServerEnv from env.ts and injects the
 * relevant config slice into each workspace package's registry.
 *
 * Why here and not inside backend/env.ts?
 * env.ts is a leaf node (schema + loader only). Importing workspace packages
 * there would create circular dependency risks in the ESM module graph.
 * The bootstrap module is the sole place responsible for wiring env → packages.
 *
 * Why not rely on static import order in index.ts?
 * ESM hoists ALL static import declarations before executing any top-level
 * code. This means setDbEnv(env) always runs *after* all module bindings are
 * resolved - but only because our packages access env lazily (via Proxy).
 * Making the side effects explicit in a dedicated module keeps index.ts clean
 * and documents the initialization contract in one place.
 *
 * Each setter is:
 * • Idempotent        - re-calling is a no-op.
 * • Runtime-validated - runs Zod.safeParse on the injected config slice, so schema drift is caught at startup, not silently at the first property access deep in request handling.
 */

import { Env as RedisEnv } from "@infrux/redis"
import { Env as StorageEnv } from "@infrux/storage"
import { Env as TrpcEnv } from "@infrux/trpc/api"
import { env } from "./env.js"

// `env` is already validated by ServerEnv.load() (Zod schema, process.exit on failure).
// These calls parse only the subset each package needs, catching any future schema drift early.
StorageEnv.initialize(env)
RedisEnv.initialize(env)
TrpcEnv.initialize(env)

console.log("[bootstrap] Environment configuration injected into all package registries ✓")
