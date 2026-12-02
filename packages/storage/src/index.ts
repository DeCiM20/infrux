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
export {
  MalformedJsonError,
  StorageConflictError,
  StorageNotFoundError,
} from "./store.js"
export {
  ConnectionsResource,
  connections,
} from "./resources/connections.js"
export {
  SshKeysResource,
  sshKeys,
  toPublicSshKeyMetadata,
} from "./resources/ssh-keys.js"
export {
  ConnectionSchema,
  type Connection,
  type CreateConnectionInput,
  type UpdateConnectionInput,
} from "./types/connection.js"
export {
  SshKeyMetadataSchema,
  type SshKeyMetadata,
  type PublicSshKeyMetadata,
  type ImportSshKeyInput,
} from "./types/ssh-key.js"
export {
  InvalidIdError,
  PathTraversalError,
  assertSafeId,
} from "./utils/paths.js"
export { guard } from "./utils/guard.js"
