import { readFileSync } from "node:fs"
import path from "node:path"
import { resourceCache } from "../../services/resource-cache.js"
import { ssh } from "../../services/ssh.js"
import type { Context } from "../../trpc.js"
import type { ListImagesInput, PruneImagesInput, PullImageInput, RemoveImageInput } from "./schema.js"

const LIST_SCRIPT = readFileSync(path.join(import.meta.dirname, "scripts", "list.sh"), "utf8").replaceAll("\r\n", "\n").trim()

export interface ImageItem {
  id: string
  repository: string
  tag: string
  sizeMb: number
  used: boolean
  created: string
}

function parseSizeMb(raw: string): number {
  const match = /^([\d.]+)\s*(B|kB|KB|MB|MiB|GB|GiB)$/i.exec(raw.trim())
  if (!match) return 0
  const val = Number(match[1])
  const unit = match[2]!.toLowerCase()
  if (unit === "b") return Math.round(val / (1024 * 1024))
  if (unit === "kb") return Math.round(val / 1024)
  if (unit === "gb" || unit === "gib") return Math.round(val * 1024)
  return Math.round(val)
}

export const list = async ({ input }: { ctx: Context; input: ListImagesInput }): Promise<ImageItem[]> => {
  return resourceCache.fetchResource({
    cid: input.cid,
    resource: "images",
    force: input.force,
    command: `sh -s <<'INFRUX_EOF'\n${LIST_SCRIPT}\nINFRUX_EOF`,
    parse: res => {
      if (res.exitCode !== 0 && !res.stdout) throw new Error(res.stderr || "Failed to list Docker images")

      const lines = res.stdout.split(/\r?\n/)
      let section: "IMAGES" | "USED" | "" = ""
      const imageRows: Array<{ ID?: string; Repository?: string; Tag?: string; Size?: string; CreatedSince?: string }> = []
      const usedRefs = new Set<string>()

      for (const line of lines) {
        const trimmed = line.trim()
        if (trimmed === "=== IMAGES ===") {
          section = "IMAGES"
          continue
        }
        if (trimmed === "=== USED ===") {
          section = "USED"
          continue
        }
        if (!trimmed) continue

        if (section === "IMAGES") imageRows.push(JSON.parse(trimmed))
        else if (section === "USED") usedRefs.add(trimmed)
      }

      return imageRows.map(row => {
        const repository = row.Repository || "<none>"
        const tag = row.Tag || "<none>"
        const fullRef = `${repository}:${tag}`
        const used = usedRefs.has(fullRef) || (tag === "latest" && usedRefs.has(repository)) || usedRefs.has(row.ID ?? "")

        return { id: row.ID ?? "", repository, tag, sizeMb: parseSizeMb(row.Size ?? ""), used, created: row.CreatedSince || "-" }
      })
    },
  })
}

export const pull = async ({ input }: { ctx: Context; input: PullImageInput }) => {
  const ref = `${input.repository}:${input.tag}`
  const res = await ssh.exec(input.cid, `docker pull "${ref}"`, { timeoutMs: 180_000 })
  if (res.exitCode !== 0) throw new Error(res.stderr || `Failed to pull "${ref}"`)

  await resourceCache.invalidateResource(input.cid, "images")
  console.info(`[images] pull cid=${input.cid} ref=${ref}`)
  return { ok: true }
}

export const remove = async ({ input }: { ctx: Context; input: RemoveImageInput }) => {
  const res = await ssh.exec(input.cid, `docker rmi "${input.imageId}"`, { timeoutMs: 30_000 })
  if (res.exitCode !== 0) throw new Error(res.stderr || `Failed to remove image "${input.imageId}"`)

  await resourceCache.invalidateResource(input.cid, "images")
  console.info(`[images] remove cid=${input.cid} imageId=${input.imageId}`)
  return { ok: true }
}

export const prune = async ({ input }: { ctx: Context; input: PruneImagesInput }) => {
  const res = await ssh.exec(input.cid, "docker image prune -a -f", { timeoutMs: 60_000 })
  if (res.exitCode !== 0) throw new Error(res.stderr || "Failed to prune unused images")

  await resourceCache.invalidateResource(input.cid, "images")
  console.info(`[images] prune cid=${input.cid}`)
  return { ok: true }
}
