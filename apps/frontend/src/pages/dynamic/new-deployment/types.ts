export type RestartPolicy = "unless-stopped" | "always" | "on-failure" | "no"
export type VolumePermission = "rw" | "ro"
export type ImageSource = "registry" | "build"
export type PortProtocol = "tcp" | "udp"
export type DependencyCondition = "service_started" | "service_healthy"

export type VolumeMount = {
  id: string
  source: string
  target: string
  permission: VolumePermission
}

export type KeyValuePair = {
  id: string
  key: string
  value: string
}

export type PortMapping = {
  id: string
  hostPort: string
  containerPort: string
  protocol: PortProtocol
  localhostOnly: boolean
}

export type ServiceDependency = {
  serviceId: string
  condition: DependencyCondition
}

export type NetworkConfig = {
  id: string
  name: string
  external: boolean
}

export type HealthcheckConfig = {
  enabled: boolean
  test: string
  interval: string
  timeout: string
  retries: string
  startPeriod: string
}

export type ResourceLimitsConfig = {
  cpus: string
  memory: string
}

export type ReplicationConfig = {
  enabled: boolean
  replicas: number
  reservations: ResourceLimitsConfig
}

export type ServiceConfig = {
  id: string
  identifier: string
  containerName: string
  source: ImageSource
  buildContext: string
  dockerfile: string
  registryUrl: string
  imagePath: string
  tag: string
  restart: RestartPolicy
  command: string
  envFile: string
  envVars: KeyValuePair[]
  ports: PortMapping[]
  dependsOn: ServiceDependency[]
  networks: string[]
  volumes: VolumeMount[]
  traefik: {
    enabled: boolean
    network: string
    domain: string
    port: string
    redirectHttp: boolean
    hsts: boolean
  }
  healthcheck: HealthcheckConfig
  resources: ResourceLimitsConfig
  replication: ReplicationConfig
  logRotation: boolean
  customLabels: KeyValuePair[]
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function createVolumeMount(): VolumeMount {
  return { id: uid(), source: "", target: "", permission: "rw" }
}

export function createKeyValuePair(key = "", value = ""): KeyValuePair {
  return { id: uid(), key, value }
}

export function createPortMapping(): PortMapping {
  return { id: uid(), hostPort: "", containerPort: "", protocol: "tcp", localhostOnly: false }
}

export function createNetwork(name = "", external = true): NetworkConfig {
  return { id: uid(), name, external }
}

export function createService(defaultRegistry = "", index = 1): ServiceConfig {
  return {
    id: uid(),
    identifier: index === 1 ? "" : `service-${index}`,
    containerName: "",
    source: "registry",
    buildContext: ".",
    dockerfile: "",
    registryUrl: defaultRegistry,
    imagePath: "",
    tag: "latest",
    restart: "unless-stopped",
    command: "",
    envFile: ".env",
    envVars: [],
    ports: [],
    dependsOn: [],
    networks: [],
    volumes: [],
    traefik: { enabled: index === 1, network: "", domain: "", port: "", redirectHttp: true, hsts: true },
    healthcheck: { enabled: false, test: "", interval: "30s", timeout: "10s", retries: "3", startPeriod: "10s" },
    resources: { cpus: "", memory: "" },
    replication: {
      enabled: false,
      replicas: 2,
      reservations: { cpus: "", memory: "" },
    },
    logRotation: true,
    customLabels: [],
  }
}

export function parseEnvFile(content: string): KeyValuePair[] {
  const pairs: KeyValuePair[] = []

  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim()
    if (!trimmed || trimmed.startsWith("#")) continue

    const line = trimmed.startsWith("export ") ? trimmed.slice(7).trim() : trimmed
    const eqIndex = line.indexOf("=")
    if (eqIndex <= 0) continue

    const key = line.slice(0, eqIndex).trim()
    let value = line.slice(eqIndex + 1).trim()

    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1)
    else {
      const commentIdx = value.indexOf(" #")
      if (commentIdx !== -1) value = value.slice(0, commentIdx).trim()
    }

    if (key) pairs.push(createKeyValuePair(key, value))
  }

  return pairs
}
