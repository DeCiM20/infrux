export type RestartPolicy = "unless-stopped" | "always" | "on-failure" | "no"
export type VolumePermission = "rw" | "ro"
export type ImageSource = "registry" | "build"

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

export type NetworkConfig = {
  id: string
  name: string
  external: boolean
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
  envFile: string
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
  customLabels: KeyValuePair[]
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function createVolumeMount(): VolumeMount {
  return { id: uid(), source: "", target: "", permission: "rw" }
}

export function createKeyValuePair(): KeyValuePair {
  return { id: uid(), key: "", value: "" }
}

export function createNetwork(name = "", external = true): NetworkConfig {
  return { id: uid(), name, external }
}

export function createService(defaultRegistry = "", index = 1): ServiceConfig {
  return {
    id: uid(),
    identifier: index === 1 ? "app" : `service-${index}`,
    containerName: index === 1 ? "app" : `service-${index}`,
    source: "registry",
    buildContext: ".",
    dockerfile: "",
    registryUrl: defaultRegistry,
    imagePath: "",
    tag: "latest",
    restart: "unless-stopped",
    envFile: ".env",
    networks: ["web", "internal"],
    volumes: [],
    traefik: { enabled: true, network: "web", domain: "", port: "3000", redirectHttp: true, hsts: true },
    customLabels: [],
  }
}
