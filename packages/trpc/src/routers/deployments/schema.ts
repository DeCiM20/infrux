import { z } from "zod"
import { CronExpressionSchema } from "../cron/schema.js"

const safeName = z.string().trim().min(1).regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/, "Invalid identifier")
const safeProjectName = z.string().trim().min(1).regex(/^[a-z0-9][a-z0-9_-]*$/, "Invalid project name")
const safeRelFile = z.string().trim().min(1).refine(p => !p.startsWith("/") && !p.includes("..") && !p.includes("\\"), "Invalid relative file path")

export const DeployNetworkSchema = z.object({ id: z.string().min(1), name: safeName, external: z.boolean().default(true) })

export const DeployVolumeSchema = z.object({ id: z.string().min(1), source: z.string().trim().min(1), target: z.string().trim().min(1).startsWith("/"), permission: z.enum(["rw", "ro"]).default("rw") })

export const DeployPortSchema = z.object({ id: z.string().min(1), hostPort: z.string().trim().regex(/^\d+$/), containerPort: z.string().trim().regex(/^\d+$/), protocol: z.enum(["tcp", "udp"]).default("tcp"), localhostOnly: z.boolean().default(false) })

export const DeployKeyValueSchema = z.object({ id: z.string().min(1), key: z.string().trim().min(1), value: z.string() })

export const DeployDependencySchema = z.object({ serviceId: z.string().min(1), condition: z.enum(["service_started", "service_healthy"]).default("service_started") })

const cpuLimit = z.string().trim().refine(v => !v || (/^\d+(\.\d+)?$/.test(v) && Number(v) > 0), "Invalid CPU value (e.g. 0.5 or 1)")
const memoryLimit = z.string().trim().refine(v => !v || ((/^\d+(\.\d+)?$/.test(v) && Number(v) > 0) || /^\d+(\.\d+)?(b|k|kb|m|mb|g|gb)$/i.test(v)), "Invalid memory value in GB (e.g. 0.5 or 1)")

export const DeployReplicationSchema = z.object({
  enabled: z.boolean().default(false),
  replicas: z.number().int().min(1).max(100).default(2),
  reservations: z.object({
    cpus: cpuLimit.default(""),
    memory: memoryLimit.default(""),
  }).default({ cpus: "", memory: "" }),
})

export const DeployServiceSchema = z.object({
  id: z.string().min(1),
  identifier: safeName,
  containerName: safeName.or(z.literal("")).default(""),
  source: z.enum(["registry", "build"]).default("registry"),
  buildContext: z.string().trim().default("."),
  dockerfile: z.string().trim().default(""),
  registryUrl: z.string().trim().default(""),
  imagePath: z.string().trim().min(1),
  tag: z.string().trim().min(1),
  restart: z.enum(["unless-stopped", "always", "on-failure", "no"]).default("unless-stopped"),
  command: z.string().trim().default(""),
  envFile: safeRelFile.or(z.literal("")).default(".env"),
  envVars: z.array(DeployKeyValueSchema).default([]),
  ports: z.array(DeployPortSchema).default([]),
  dependsOn: z.array(DeployDependencySchema).default([]),
  networks: z.array(safeName).default([]),
  volumes: z.array(DeployVolumeSchema).default([]),
  traefik: z.object({
    enabled: z.boolean().default(true),
    network: z.string().trim().default(""),
    domain: z.string().trim().default(""),
    port: z.string().trim().default(""),
    redirectHttp: z.boolean().default(true),
    hsts: z.boolean().default(true),
  }),
  healthcheck: z.object({
    enabled: z.boolean().default(false),
    test: z.string().trim().default(""),
    interval: z.string().trim().default("30s"),
    timeout: z.string().trim().default("10s"),
    retries: z.string().trim().default("3"),
    startPeriod: z.string().trim().default("10s"),
  }),
  resources: z.object({
    cpus: cpuLimit.default(""),
    memory: memoryLimit.default(""),
  }),
  replication: DeployReplicationSchema.default({
    enabled: false,
    replicas: 2,
    reservations: { cpus: "", memory: "" },
  }),
  logRotation: z.boolean().default(true),
  customLabels: z.array(DeployKeyValueSchema).default([]),
}).superRefine((svc, ctx) => {
  if (svc.replication.enabled && svc.replication.replicas > 1) {
    if (svc.containerName.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["containerName"],
        message: "container_name cannot be set when replicas > 1",
      })
    }
    if (svc.ports.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ports"],
        message: "Fixed host port mappings cannot be used when replicas > 1",
      })
    }
  }
})

export const ListDeploymentsInputSchema = z.object({ cid: z.string().min(1) })
export const ListNetworksInputSchema = z.object({ cid: z.string().min(1), force: z.boolean().default(false) })
export const RollbackDeploymentInputSchema = z.object({ cid: z.string().min(1), deploymentId: z.string().min(1), passphrase: z.string().optional() })

export const AutoDeploySchema = z.object({
  enabled: z.boolean().default(false),
  schedule: CronExpressionSchema.default("*/15 * * * *"),
  autoRollback: z.boolean().default(true),
})

export const DeployStackInputSchema = z.object({ cid: z.string().min(1), projectName: safeProjectName, networks: z.array(DeployNetworkSchema).min(1), services: z.array(DeployServiceSchema).min(1), autoDeploy: AutoDeploySchema.optional(), passphrase: z.string().optional() })

export type AutoDeployInput = z.infer<typeof AutoDeploySchema>

export type DeployNetworkInput = z.infer<typeof DeployNetworkSchema>
export type DeployServiceInput = z.infer<typeof DeployServiceSchema>
export type ListDeploymentsInput = z.infer<typeof ListDeploymentsInputSchema>
export type ListNetworksInput = z.infer<typeof ListNetworksInputSchema>
export type RollbackDeploymentInput = z.infer<typeof RollbackDeploymentInputSchema>
export type DeployStackInput = z.infer<typeof DeployStackInputSchema>

export default { ListDeploymentsInputSchema, ListNetworksInputSchema, RollbackDeploymentInputSchema, DeployStackInputSchema }
