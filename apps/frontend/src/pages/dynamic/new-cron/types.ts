import { Box, FolderClosed, Globe, Terminal, Trash2 } from "lucide-react"
import type { RouterOutputsClient } from "~/lib/trpc"
import { detectPreset, type SchedulePreset } from "../cron/schedule"

export type ManagedCronJob = RouterOutputsClient["cron"]["list"]["jobs"][number]
export type CronJobType = ManagedCronJob["type"]

export interface CronFormState {
  name: string
  type: CronJobType
  schedule: string
  preset: SchedulePreset
  enabled: boolean
  saveLogs: boolean
  preventOverlap: boolean
  pruneDanglingImages: boolean
  pruneUnusedImages: boolean
  pruneStoppedContainers: boolean
  pruneBuildCache: boolean
  containerName: string
  projectName: string
  projectAction: "restart" | "pull-recreate"
  httpMethod: "GET" | "POST"
  httpUrl: string
  httpHeader: string
  command: string
  workdir: string
}

export interface CronFormErrors {
  name?: string
  schedule?: string
  cleanup?: string
  containerName?: string
  projectName?: string
  httpUrl?: string
  command?: string
}

// Card options shown in the job type selector
export const JOB_TYPES: { value: CronJobType; label: string; icon: typeof Terminal; hint: string }[] = [{ value: "docker-cleanup", label: "Docker Cleanup", icon: Trash2, hint: "Prune images, containers & cache" }, { value: "container-exec", label: "Container Exec", icon: Box, hint: "Run a command inside a container" }, { value: "project-action", label: "Project Action", icon: FolderClosed, hint: "Restart or pull a Compose stack" }, { value: "http", label: "HTTP Trigger", icon: Globe, hint: "Call a webhook or health URL" }, { value: "custom", label: "Custom Shell", icon: Terminal, hint: "Run any bash command on host" }]

// Build initial form state directly from an existing job or clean defaults
export function createInitialCronState(editing: ManagedCronJob | null): CronFormState {
  const schedule = editing?.schedule ?? "0 2 * * *"
  return { name: editing?.name ?? "", type: editing?.type ?? "docker-cleanup", schedule, preset: detectPreset(schedule), enabled: editing?.enabled ?? true, saveLogs: editing?.saveLogs ?? true, preventOverlap: editing?.preventOverlap ?? false, pruneDanglingImages: editing?.config.pruneDanglingImages ?? true, pruneUnusedImages: editing?.config.pruneUnusedImages ?? false, pruneStoppedContainers: editing?.config.pruneStoppedContainers ?? false, pruneBuildCache: editing?.config.pruneBuildCache ?? false, containerName: editing?.config.containerName ?? "", projectName: editing?.config.projectName ?? "", projectAction: editing?.config.projectAction ?? "pull-recreate", httpMethod: editing?.config.httpMethod ?? "POST", httpUrl: editing?.config.httpUrl ?? "", httpHeader: editing?.config.httpHeader ?? "", command: editing?.config.command ?? "", workdir: editing?.config.workdir ?? "" }
}
