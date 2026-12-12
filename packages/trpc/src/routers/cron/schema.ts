import { z } from "zod"

// Allow only standard cron characters (digits, *, commas, ranges, steps) to prevent shell injection
const cronFieldRegex = /^[0-9*,/-]+$/

// Validate a standard 5-field cron expression (minute hour day-of-month month day-of-week)
export const CronExpressionSchema = z.string().trim().refine(val => {
  const parts = val.split(/\s+/)
  return parts.length === 5 && parts.every(p => cronFieldRegex.test(p))
}, "Cron expression must have 5 valid fields (e.g. '0 2 * * *')")

// Supported cron job templates plus raw custom shell commands
export const CronJobTypeSchema = z.enum(["auto-deploy", "docker-cleanup", "container-exec", "project-action", "http", "custom"])

// Combined configuration fields used across all cron job types
export const CronJobConfigSchema = z.object({
  // Docker cleanup flags
  pruneDanglingImages: z.boolean().optional(),
  pruneUnusedImages: z.boolean().optional(),
  pruneStoppedContainers: z.boolean().optional(),
  pruneBuildCache: z.boolean().optional(),
  // Target container name for docker exec jobs
  containerName: z.string().trim().regex(/^[a-zA-Z0-9_.-]+$/, "Invalid container name").optional(),
  // Target Compose project name and action
  projectName: z.string().trim().regex(/^[a-zA-Z0-9_.-]+$/, "Invalid project name").optional(),
  projectAction: z.enum(["restart", "pull-recreate"]).optional(),
  // Auto-deploy configuration
  autoRollback: z.boolean().optional(),
  // HTTP webhook trigger settings
  httpMethod: z.enum(["GET", "POST"]).optional(),
  httpUrl: z.string().trim().url("Invalid URL").optional(),
  httpHeader: z.string().trim().max(500).optional(),
  // Command string (shared by container-exec and custom) and optional host working directory
  command: z.string().trim().max(2000).optional(),
  workdir: z.string().trim().max(500).optional(),
})

export const ListCronJobsInputSchema = z.object({ cid: z.string().min(1), force: z.boolean().optional() })

export const CreateCronJobInputSchema = z.object({ cid: z.string().min(1), name: z.string().trim().min(1, "Name is required").max(80), schedule: CronExpressionSchema, type: CronJobTypeSchema, config: CronJobConfigSchema, enabled: z.boolean().default(true), saveLogs: z.boolean().default(true), preventOverlap: z.boolean().default(false) })

export const UpdateCronJobInputSchema = CreateCronJobInputSchema.extend({ id: z.string().min(1).regex(/^[a-zA-Z0-9_-]+$/) })

export const ToggleCronJobInputSchema = z.object({ cid: z.string().min(1), id: z.string().min(1).regex(/^[a-zA-Z0-9_-]+$/), enabled: z.boolean() })

export const CronJobIdInputSchema = z.object({ cid: z.string().min(1), id: z.string().min(1).regex(/^[a-zA-Z0-9_-]+$/) })

export const CronJobLogsInputSchema = CronJobIdInputSchema.extend({ tail: z.number().int().min(10).max(1000).default(200) })

export const InstallCronInputSchema = z.object({ cid: z.string().min(1) })

export type CronJobType = z.infer<typeof CronJobTypeSchema>
export type CronJobConfig = z.infer<typeof CronJobConfigSchema>
export type ListCronJobsInput = z.infer<typeof ListCronJobsInputSchema>
export type CreateCronJobInput = z.infer<typeof CreateCronJobInputSchema>
export type UpdateCronJobInput = z.infer<typeof UpdateCronJobInputSchema>
export type ToggleCronJobInput = z.infer<typeof ToggleCronJobInputSchema>
export type CronJobIdInput = z.infer<typeof CronJobIdInputSchema>
export type CronJobLogsInput = z.infer<typeof CronJobLogsInputSchema>
export type InstallCronInput = z.infer<typeof InstallCronInputSchema>

export default { ListCronJobsInputSchema, CreateCronJobInputSchema, UpdateCronJobInputSchema, ToggleCronJobInputSchema, CronJobIdInputSchema, CronJobLogsInputSchema, InstallCronInputSchema }
