import { randomUUID } from "node:crypto"
import { z } from "zod"
import { atomicWriteJson, deleteFileIfExists, readJsonFile, resolveSafePath } from "../store.js"
import { type CreateDeploymentInput, type DeploymentRecord, DeploymentRecordSchema, type UpdateDeploymentInput } from "../types/deployment.js"
import { assertSafeId, getDeploymentsDir } from "../utils/paths.js"

const DeploymentListSchema = z.array(DeploymentRecordSchema)
const MAX_RECORDS_PER_INSTANCE = 100

export class DeploymentsResource {
  private getFilePath(cid: string): string {
    const safeCid = assertSafeId(cid, "connectionId")
    return resolveSafePath(getDeploymentsDir(), `${safeCid}.json`)
  }

  public async list(cid: string): Promise<DeploymentRecord[]> {
    const items = await readJsonFile(this.getFilePath(cid), DeploymentListSchema)
    return items ?? []
  }

  public async get(cid: string, id: string): Promise<DeploymentRecord | null> {
    const items = await this.list(cid)
    return items.find(item => item.id === id) ?? null
  }

  public async getLastSuccessfulVersion(cid: string, projectName: string): Promise<string> {
    const items = await this.list(cid)
    const match = items.find(item => item.projectName === projectName && item.status === "Success")
    return match?.version ?? "—"
  }

  public async create(input: CreateDeploymentInput): Promise<DeploymentRecord> {
    const filePath = this.getFilePath(input.cid)
    const existing = await this.list(input.cid)

    const record = DeploymentRecordSchema.parse({ id: randomUUID(), cid: assertSafeId(input.cid, "connectionId"), projectName: input.projectName, version: input.version, previousVersion: input.previousVersion ?? "—", services: input.services ?? [], status: input.status ?? "In progress", trigger: input.trigger ?? "Manual", startedAt: new Date().toISOString(), finishedAt: null, durationMs: null, output: "", composeYaml: input.composeYaml ?? "" })

    const next = [record, ...existing].slice(0, MAX_RECORDS_PER_INSTANCE)
    await atomicWriteJson(filePath, next)
    return record
  }

  public async update(cid: string, id: string, patch: UpdateDeploymentInput): Promise<DeploymentRecord | null> {
    const filePath = this.getFilePath(cid)
    const existing = await this.list(cid)
    const idx = existing.findIndex(item => item.id === id)
    if (idx === -1) return null

    const updated = DeploymentRecordSchema.parse({ ...existing[idx], ...patch })
    const next = existing.map((item, i) => (i === idx ? updated : item))
    await atomicWriteJson(filePath, next)
    return updated
  }

  public async deleteForConnection(cid: string): Promise<boolean> {
    return deleteFileIfExists(this.getFilePath(cid))
  }
}

export const deployments = new DeploymentsResource()
