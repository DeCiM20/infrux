import path from "node:path"
import { env } from "../env.js"

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/

export class InvalidIdError extends Error {
  constructor(id: string, label = "id") {
    super(`[storage] Invalid ${label}: "${id}". Only alphanumeric characters, hyphens, and underscores are allowed.`)
    this.name = "InvalidIdError"
  }
}

export class PathTraversalError extends Error {
  constructor(targetPath: string) {
    super(`[storage] Path traversal detected: "${targetPath}"`)
    this.name = "PathTraversalError"
  }
}

export function assertSafeId(value: string, label = "id"): string {
  const trimmed = value.trim()
  if (!SAFE_ID_REGEX.test(trimmed)) {
    throw new InvalidIdError(value, label)
  }
  return trimmed
}

export function getDataDir(): string {
  try {
    return path.resolve(env.DATA_DIR)
  } catch {
    return path.resolve("./data")
  }
}

export function resolveSafePath(baseDir: string, ...segments: string[]): string {
  const resolvedBase = path.resolve(baseDir)
  const target = path.resolve(resolvedBase, ...segments)
  const relative = path.relative(resolvedBase, target)
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new PathTraversalError(target)
  }
  return target
}

export function getConfigDir(): string {
  return resolveSafePath(getDataDir(), "config")
}

export function getConnectionsDir(): string {
  return resolveSafePath(getDataDir(), "connections")
}

export function getDeploymentsDir(): string {
  return resolveSafePath(getDataDir(), "deployments")
}

export function getSshDir(): string {
  return resolveSafePath(getDataDir(), "ssh")
}

export function getSshKeyDir(keyId: string): string {
  return resolveSafePath(getSshDir(), assertSafeId(keyId, "keyId"))
}
