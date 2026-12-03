import { z } from "zod"

export const AddServerInputSchema = z.object({ name: z.string().min(1), host: z.string().min(1), port: z.number().int().min(1).max(65535).default(22), username: z.string().min(1), region: z.string().trim().default(""), privateKey: z.string().min(1), publicKey: z.string().optional(), knownHosts: z.string().min(1), passphraseRequired: z.boolean().default(false), passphrase: z.string().optional(), verifyConnection: z.boolean().default(true) })

export const UpdateServerInputSchema = z.object({ cid: z.string().min(1), name: z.string().trim().min(1), host: z.string().trim().min(1), port: z.number().int().min(1).max(65535), username: z.string().trim().min(1), region: z.string().trim().default("") })

export const TestConnectionInputSchema = z.object({ cid: z.string().min(1), passphrase: z.string().optional(), host: z.string().trim().min(1).optional(), port: z.number().int().min(1).max(65535).optional(), username: z.string().trim().min(1).optional() })

export const DisconnectServerInputSchema = z.object({ cid: z.string().min(1) })
export const ConnectionStatusInputSchema = z.object({ cid: z.string().min(1) })
export const RemoveServerInputSchema = z.object({ cid: z.string().min(1), key: z.boolean().default(true) })

export type AddServerInput = z.infer<typeof AddServerInputSchema>
export type UpdateServerInput = z.infer<typeof UpdateServerInputSchema>
export type TestConnectionInput = z.infer<typeof TestConnectionInputSchema>
export type DisconnectServerInput = z.infer<typeof DisconnectServerInputSchema>
export type ConnectionStatusInput = z.infer<typeof ConnectionStatusInputSchema>
export type RemoveServerInput = z.infer<typeof RemoveServerInputSchema>

export default { AddServerInputSchema, UpdateServerInputSchema, TestConnectionInputSchema, DisconnectServerInputSchema, ConnectionStatusInputSchema, RemoveServerInputSchema }
