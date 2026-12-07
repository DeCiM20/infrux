import type { CronFormErrors, CronFormState } from "./types"

const CRON_FIELD_REGEX = /^[0-9*,/-]+$/

// Validate a 5-field cron expression on the client before submitting
export function isValidCronExpression(expr: string): boolean {
  const parts = expr.trim().split(/\s+/)
  return parts.length === 5 && parts.every(p => CRON_FIELD_REGEX.test(p))
}

// Validate all fields for the active job type and return per-field error messages
export function validateCronForm(state: CronFormState, effectiveContainer: string, effectiveProject: string): CronFormErrors {
  const out: CronFormErrors = {}
  if (!state.name.trim()) out.name = "Job name is required"
  if (!isValidCronExpression(state.schedule)) out.schedule = "Enter a valid 5-field cron expression (e.g. 0 2 * * *)"
  if (state.type === "docker-cleanup" && !state.pruneDanglingImages && !state.pruneUnusedImages && !state.pruneStoppedContainers && !state.pruneBuildCache) out.cleanup = "Select at least one Docker cleanup target"

  if (state.type === "container-exec") {
    if (!effectiveContainer.trim()) out.containerName = "Select or enter a container name"
    if (!state.command.trim()) out.command = "Command is required"
  }

  if (state.type === "project-action" && !effectiveProject.trim()) out.projectName = "Select or enter a Compose project name"

  if (state.type === "http") {
    try {
      new URL(state.httpUrl.trim())
    } catch {
      out.httpUrl = "Enter a valid http:// or https:// URL"
    }
  }

  if (state.type === "custom" && !state.command.trim()) out.command = "Shell command is required"
  return out
}

// Build a live preview of the command that will be scheduled on the VPS
export function buildCommandPreview(state: CronFormState, appsDir: string, effectiveContainer: string, effectiveProject: string): string {
  if (state.type === "docker-cleanup") {
    const parts: string[] = []
    if (state.pruneStoppedContainers) parts.push("docker container prune -f")
    if (state.pruneUnusedImages) parts.push("docker image prune -af")
    else if (state.pruneDanglingImages) parts.push("docker image prune -f")
    if (state.pruneBuildCache) parts.push("docker builder prune -f")
    return parts.join(" && ") || "(select at least one cleanup target)"
  }

  if (state.type === "container-exec") return `docker exec ${effectiveContainer || "<container>"} sh -lc '${state.command || "<command>"}'`

  if (state.type === "project-action") {
    const dir = `${appsDir.replace(/\/+$/, "")}/${effectiveProject || "<project>"}`
    const cmd = state.projectAction === "pull-recreate" ? "docker compose pull && docker compose up -d" : "docker compose restart"
    return `cd '${dir}' && ${cmd}`
  }

  if (state.type === "http") {
    const header = state.httpHeader.trim() ? ` -H '${state.httpHeader.trim()}'` : ""
    return `curl -fsSL -X ${state.httpMethod}${header} '${state.httpUrl || "https://..."}'`
  }

  return state.workdir.trim() ? `cd '${state.workdir.trim()}' && ${state.command || "<command>"}` : state.command || "<command>"
}

// Build the type-specific config payload expected by the tRPC cron router
export function buildCronConfig(state: CronFormState, effectiveContainer: string, effectiveProject: string) {
  if (state.type === "docker-cleanup") return { pruneDanglingImages: state.pruneDanglingImages, pruneUnusedImages: state.pruneUnusedImages, pruneStoppedContainers: state.pruneStoppedContainers, pruneBuildCache: state.pruneBuildCache }
  if (state.type === "container-exec") return { containerName: effectiveContainer.trim(), command: state.command.trim() }
  if (state.type === "project-action") return { projectName: effectiveProject.trim(), projectAction: state.projectAction }
  if (state.type === "http") return { httpMethod: state.httpMethod, httpUrl: state.httpUrl.trim(), ...(state.httpHeader.trim() ? { httpHeader: state.httpHeader.trim() } : {}) }
  return { command: state.command.trim(), ...(state.workdir.trim() ? { workdir: state.workdir.trim() } : {}) }
}
