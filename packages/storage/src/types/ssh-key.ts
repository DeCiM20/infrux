import { z } from "zod"

export const SshKeyMetadataSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  privateKeyPath: z.string().min(1),
  publicKeyPath: z.string().min(1).optional(),
  knownHostsPath: z.string().min(1),
  algorithm: z.string().optional(),
  fingerprint: z.string().optional(),
  passphraseRequired: z.boolean().default(false),
  createdAt: z.string(),
})

export type SshKeyMetadata = z.infer<typeof SshKeyMetadataSchema>

/**
 * Sanitized SSH key metadata safe for frontend APIs (omits internal filesystem paths).
 */
export interface PublicSshKeyMetadata {
  id: string
  name: string
  hasPublicKey: boolean
  algorithm?: string
  fingerprint?: string
  passphraseRequired: boolean
  createdAt: string
}

export interface ImportSshKeyInput {
  id?: string
  name: string
  privateKey: string
  publicKey?: string
  knownHosts?: string
  algorithm?: string
  fingerprint?: string
  passphraseRequired?: boolean
}
