import { randomUUID } from "node:crypto"
import { mkdir, rename, writeFile } from "node:fs/promises"
import path from "node:path"

const writeQueues = new Map<string, Promise<void>>()

export interface AtomicWriteOptions {
  mode?: number
  dirMode?: number
}

/**
 * Serializes concurrent writes to the same file path and writes atomically
 * via a temporary file + rename.
 */
export async function atomicWriteFile(
  filePath: string,
  content: string,
  options: AtomicWriteOptions = {},
): Promise<void> {
  const resolved = path.resolve(filePath)
  const previous = writeQueues.get(resolved) ?? Promise.resolve()

  const next = previous
    .catch(() => undefined)
    .then(async () => {
      await mkdir(path.dirname(resolved), {
        recursive: true,
        mode: options.dirMode ?? 0o755,
      })
      const tempPath = `${resolved}.${randomUUID()}.tmp`
      await writeFile(tempPath, content, {
        encoding: "utf8",
        mode: options.mode,
      })
      await rename(tempPath, resolved)
    })

  writeQueues.set(resolved, next)
  try {
    await next
  } finally {
    if (writeQueues.get(resolved) === next) {
      writeQueues.delete(resolved)
    }
  }
}

export async function atomicWriteJson(
  filePath: string,
  data: unknown,
  options: AtomicWriteOptions = {},
): Promise<void> {
  await atomicWriteFile(filePath, JSON.stringify(data, null, 2), options)
}
