import { z } from "zod"

export const DeploymentStatusSchema = z.enum(["In progress", "Success", "Failed"])
export type DeploymentStatus = z.infer<typeof DeploymentStatusSchema>

export const DeploymentTriggerSchema = z.enum(["Manual", "Rollback"])
export type DeploymentTrigger = z.infer<typeof DeploymentTriggerSchema>

export const DeploymentServiceSummarySchema = z.object({
  identifier: z.string().min(1),
  image: z.string().min(1),
})
export type DeploymentServiceSummary = z.infer<typeof DeploymentServiceSummarySchema>

export const DeploymentRecordSchema = z.object({
  id: z.string().min(1),
  cid: z.string().min(1),
  projectName: z.string().min(1),
  version: z.string().min(1),
  previousVersion: z.string().default("-"),
  services: z.array(DeploymentServiceSummarySchema).default([]),
  status: DeploymentStatusSchema,
  trigger: DeploymentTriggerSchema.default("Manual"),
  startedAt: z.string(),
  finishedAt: z.string().nullable().default(null),
  durationMs: z.number().int().nonnegative().nullable().default(null),
  output: z.string().default(""),
  composeYaml: z.string().default(""),
})

export type DeploymentRecord = z.infer<typeof DeploymentRecordSchema>

export interface CreateDeploymentInput {
  cid: string
  projectName: string
  version: string
  previousVersion?: string
  services?: DeploymentServiceSummary[]
  status?: DeploymentStatus
  trigger?: DeploymentTrigger
  composeYaml?: string
}

export interface UpdateDeploymentInput {
  status?: DeploymentStatus
  finishedAt?: string | null
  durationMs?: number | null
  output?: string
}
