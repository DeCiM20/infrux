import { z } from "zod"

export const AddServerInputSchema = z.object({
  name: z.string().min(1),
  host: z.string().min(1),
  port: z.number().int().min(1).max(65535).default(22),
  username: z.string().min(1),
  privateKey: z.string().min(1),
  publicKey: z.string().optional(),
  knownHosts: z.string().min(1),
  passphraseRequired: z.boolean().default(false),
  passphrase: z.string().optional(),
  verifyConnection: z.boolean().default(true),
})

export const TestConnectionInputSchema = z.object({ cid: z.string().min(1), passphrase: z.string().optional() })

export const RemoveServerInputSchema = z.object({ cid: z.string().min(1), key: z.boolean().default(true) })

export type AddServerInput = z.infer<typeof AddServerInputSchema>
export type TestConnectionInput = z.infer<typeof TestConnectionInputSchema>
export type RemoveServerInput = z.infer<typeof RemoveServerInputSchema>

export default { AddServerInputSchema, TestConnectionInputSchema, RemoveServerInputSchema }
