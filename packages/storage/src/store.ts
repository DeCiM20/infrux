import { readFile, rm, stat } from "node:fs/promises"
import type { z } from "zod"
import { atomicWriteJson } from "./utils/atomic-write.js"
import { resolveSafePath } from "./utils/paths.js"

export class StorageNotFoundError extends Error {
  constructor(resource: string, id?: string) {
    super(id ? `[storage] ${resource} "${id}" not found` : `[storage] ${resource} not found`)
    this.name = "StorageNotFoundError"
  }
}

export class MalformedJsonError extends Error {
  constructor(filePath: string, cause?: unknown) {
    super(`[storage] Malformed JSON in "${filePath}": ${cause instanceof Error ? cause.message : String(cause)}`)
    this.name = "MalformedJsonError"
  }
}

export class StorageConflictError extends Error {
  constructor(message: string) {
    super(`[storage] ${message}`)
    this.name = "StorageConflictError"
  }
}

export async function readJsonFile<T>(filePath: string, schema?: z.ZodType<T>): Promise<T | null> {
  let raw: string
  try {
    raw = await readFile(filePath, "utf8")
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null
    throw err
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (err) {
    throw new MalformedJsonError(filePath, err)
  }

  return schema ? schema.parse(parsed) : (parsed as T)
}

export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await stat(filePath)
    return true
  } catch {
    return false
  }
}

export async function deleteFileIfExists(filePath: string): Promise<boolean> {
  try {
    await rm(filePath)
    return true
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return false
    throw err
  }
}

export { atomicWriteJson, resolveSafePath }
