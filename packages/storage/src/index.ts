import { mkdir } from "node:fs/promises"
import { guard } from "./utils/guard.js"
import { getDataDir } from "./utils/paths.js"

export class Storage {
  private constructor() {
    throw new Error("Storage cannot be instantiated")
  }

  public static async init(): Promise<void> {
    await mkdir(getDataDir(), { recursive: true })
  }

  public static async healthCheck(): Promise<boolean> {
    const [_, error] = await guard(() => mkdir(getDataDir(), { recursive: true }))
    return !error
  }
}

export { Env, env } from "./env.js"
export { ConnectionsResource, connections } from "./resources/connections.js"
export { DeploymentsResource, deployments } from "./resources/deployments.js"
export { SshKeysResource, sshKeys, toPublicSshKeyMetadata } from "./resources/ssh-keys.js"
export { MalformedJsonError, StorageConflictError, StorageNotFoundError } from "./store.js"
export { type Connection, ConnectionSchema, type CreateConnectionInput, type RegistryConfig, RegistryConfigSchema, type RegistryProvider, RegistryProviderSchema, type UpdateConnectionInput } from "./types/connection.js"
export { type CreateDeploymentInput, type DeploymentRecord, DeploymentRecordSchema, type DeploymentServiceSummary, DeploymentServiceSummarySchema, type DeploymentStatus, DeploymentStatusSchema, type DeploymentTrigger, DeploymentTriggerSchema, type UpdateDeploymentInput } from "./types/deployment.js"
export { type ImportSshKeyInput, type PublicSshKeyMetadata, type SshKeyMetadata, SshKeyMetadataSchema } from "./types/ssh-key.js"
export { guard } from "./utils/guard.js"
export { assertSafeId, InvalidIdError, PathTraversalError } from "./utils/paths.js"
