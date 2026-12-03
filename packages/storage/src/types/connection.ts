import { z } from "zod"

export const ConnectionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  host: z.string().min(1),
  port: z.number().int().min(1).max(65535).default(22),
  username: z.string().min(1),
  region: z.string().default(""),
  authMethod: z.literal("private_key").default("private_key"),
  sshKeyId: z.string().min(1),
  appsDir: z.string().min(1).nullable().default(null),
  passphraseRequired: z.boolean().default(false),
  hostVerification: z.object({ strictHostKeyChecking: z.literal(true).default(true) }),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export type Connection = z.infer<typeof ConnectionSchema>

export interface CreateConnectionInput {
  id?: string
  name: string
  host: string
  port?: number
  username: string
  region?: string
  sshKeyId: string
  passphraseRequired?: boolean
}

export interface UpdateConnectionInput {
  name?: string
  host?: string
  port?: number
  username?: string
  region?: string
  sshKeyId?: string
  appsDir?: string | null
  passphraseRequired?: boolean
}
