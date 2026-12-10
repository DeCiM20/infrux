import type { NetworkConfig, ServiceConfig } from "./types"

const PROJECT_NAME_RE = /^[a-z0-9][a-z0-9_-]*$/
const IDENTIFIER_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/
const DOMAIN_RE = /^(localhost|([a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+[a-zA-Z]{2,})$/
const ENV_KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/
const POSITIVE_DECIMAL_RE = /^\d+(\.\d+)?$/

function isPositiveDecimal(value: string): boolean {
  return POSITIVE_DECIMAL_RE.test(value) && Number(value) > 0
}

export type ServiceValidationErrors = Record<string, string>

export type DeploymentValidationResult = {
  valid: boolean
  projectName?: string
  networks: Record<string, string>
  networksError?: string
  services: Record<string, ServiceValidationErrors>
  errorCount: number
  firstError: string | null
}

function isValidPort(value: string): boolean {
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 && n <= 65535
}

export function validateDeployment(projectName: string, networks: NetworkConfig[], services: ServiceConfig[]): DeploymentValidationResult {
  const networkErrors: Record<string, string> = {}
  const serviceErrors: Record<string, ServiceValidationErrors> = {}
  const allMessages: string[] = []

  let projectError: string | undefined
  const trimmedProject = projectName.trim()
  if (!trimmedProject) {
    projectError = "Project name is required."
    allMessages.push(projectError)
  } else if (!PROJECT_NAME_RE.test(trimmedProject)) {
    projectError = "Use lowercase letters, numbers, hyphens, or underscores (must start with a letter or number)."
    allMessages.push(projectError)
  }

  let networksError: string | undefined
  if (networks.length === 0) {
    networksError = "At least one Compose network is required."
    allMessages.push(networksError)
  }

  const seenNetworkNames = new Map<string, string>()
  for (const net of networks) {
    const name = net.name.trim()
    if (!name) {
      networkErrors[net.id] = "Network name is required."
      allMessages.push("Network name is required.")
    } else if (!IDENTIFIER_RE.test(name)) {
      networkErrors[net.id] = "Invalid network name."
      allMessages.push(`Invalid network name "${name}".`)
    } else if (seenNetworkNames.has(name)) {
      networkErrors[net.id] = `Duplicate network "${name}".`
      allMessages.push(`Duplicate network "${name}".`)
    } else seenNetworkNames.set(name, net.id)
  }

  const validNetworkSet = new Set(seenNetworkNames.keys())
  const seenIdentifiers = new Set<string>()
  const seenContainerNames = new Set<string>()

  for (const svc of services) {
    const errs: ServiceValidationErrors = {}
    const pushErr = (key: string, msg: string) => {
      errs[key] = msg
      allMessages.push(msg)
    }

    const identifier = svc.identifier.trim()
    if (!identifier) pushErr("identifier", "Service identifier is required.")
    else if (!IDENTIFIER_RE.test(identifier)) pushErr("identifier", "Must start with alphanumeric and contain only letters, numbers, '.', '_', or '-'.")
    else if (seenIdentifiers.has(identifier)) pushErr("identifier", `Duplicate service identifier "${identifier}".`)
    else seenIdentifiers.add(identifier)

    const isReplicated = svc.replication.enabled && svc.replication.replicas > 1
    const containerName = svc.containerName.trim()
    if (containerName) {
      if (isReplicated) pushErr("containerName", "Container name cannot be set when replicas > 1.")
      else if (!IDENTIFIER_RE.test(containerName)) pushErr("containerName", "Invalid container name format.")
      else if (seenContainerNames.has(containerName)) pushErr("containerName", `Duplicate container name "${containerName}".`)
      else seenContainerNames.add(containerName)
    }

    if (svc.replication.enabled) {
      if (!Number.isInteger(svc.replication.replicas) || svc.replication.replicas < 1 || svc.replication.replicas > 100) pushErr("replication.replicas", "Replicas must be a whole number between 1 and 100.")
      const resCpus = svc.replication.reservations.cpus.trim()
      if (resCpus && !isPositiveDecimal(resCpus)) pushErr("replication.reservations.cpus", "Enter a positive CPU value (e.g. 0.25 or 1).")
      const resMem = svc.replication.reservations.memory.trim()
      if (resMem && !isPositiveDecimal(resMem)) pushErr("replication.reservations.memory", "Enter a positive memory size in GB (e.g. 0.25 or 1).")
    }

    const limitCpus = svc.resources.cpus.trim()
    if (limitCpus && !isPositiveDecimal(limitCpus)) pushErr("resources.cpus", "Enter a positive CPU value (e.g. 0.5 or 1.0).")
    const limitMem = svc.resources.memory.trim()
    if (limitMem && !isPositiveDecimal(limitMem)) pushErr("resources.memory", "Enter a positive memory size in GB (e.g. 0.5 or 1).")

    if (svc.source === "build") {
      if (!svc.buildContext.trim()) pushErr("buildContext", "Build context is required when building from Dockerfile.")
      if (!svc.dockerfile.trim()) pushErr("dockerfile", "Dockerfile path is required when building from Dockerfile.")
    }

    if (!svc.imagePath.trim()) pushErr("imagePath", "Image path is required.")
    if (!svc.tag.trim()) pushErr("tag", "Image tag is required.")

    const hasEnvVars = svc.envVars.length > 0
    if (hasEnvVars && !svc.envFile.trim()) pushErr("envFile", "Env file name is required when environment variables are defined.")

    for (const env of svc.envVars) {
      const k = env.key.trim()
      if (!k) pushErr(`env.${env.id}`, "Variable key is required.")
      else if (!ENV_KEY_RE.test(k)) pushErr(`env.${env.id}`, `Invalid env key "${k}".`)
    }

    if (svc.traefik.enabled) {
      const domain = svc.traefik.domain.trim()
      if (!domain) pushErr("traefik.domain", "Domain is required when Traefik routing is enabled.")
      else if (!DOMAIN_RE.test(domain)) pushErr("traefik.domain", "Enter a valid domain (e.g. api.example.com).")

      if (!svc.traefik.port.trim() || !isValidPort(svc.traefik.port.trim())) pushErr("traefik.port", "Enter a valid container port (1–65535).")

      const traefikNet = svc.traefik.network.trim()
      if (!traefikNet) pushErr("traefik.network", "Select a Traefik network.")
      else if (!svc.networks.includes(traefikNet)) pushErr("traefik.network", `Service must also be attached to "${traefikNet}" under Networks.`)
    }

    if (svc.traefik.enabled && (svc.networks.length === 0 || !svc.networks.some(n => validNetworkSet.has(n)))) pushErr("networks", "Select at least one network when Traefik routing is enabled.")

    if (isReplicated && svc.ports.length > 0) pushErr("ports", "Fixed host port bindings cannot be used when replicas > 1. Use Traefik or remove published ports.")

    for (const port of svc.ports) {
      if (!isValidPort(port.hostPort.trim()) || !isValidPort(port.containerPort.trim())) pushErr(`port.${port.id}`, "Both host and container ports must be between 1 and 65535.")
    }

    for (const vol of svc.volumes) {
      if (!vol.source.trim() || !vol.target.trim()) pushErr(`volume.${vol.id}`, "Both host/volume source and container target path are required.")
      else if (!vol.target.trim().startsWith("/")) pushErr(`volume.${vol.id}`, "Container path must be an absolute path starting with '/'.")
    }

    for (const lbl of svc.customLabels) {
      if (!lbl.key.trim()) pushErr(`label.${lbl.id}`, "Label key is required.")
    }

    if (svc.healthcheck.enabled && !svc.healthcheck.test.trim()) pushErr("healthcheck.test", "Healthcheck test command is required when enabled.")
    if (Object.keys(errs).length > 0) serviceErrors[svc.id] = errs
  }

  return { valid: allMessages.length === 0, projectName: projectError, networks: networkErrors, networksError, services: serviceErrors, errorCount: allMessages.length, firstError: allMessages[0] ?? null }
}
