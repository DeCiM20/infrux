import { z } from "zod"

export const RegistryProviderSchema = z.enum(["ghcr", "dockerhub", "custom"])

export const RegistryStatusInputSchema = z.object({ cid: z.string().min(1), force: z.boolean().default(false) })

export const ConnectRegistryInputSchema = z.object({
  cid: z.string().min(1),
  provider: RegistryProviderSchema,
  registryUrl: z.string().trim().min(1).regex(/^[a-zA-Z0-9.-]+(:[0-9]+)?$/, "Must be a valid registry host"),
  username: z.string().trim().min(1),
  token: z.string().min(1),
  passphrase: z.string().optional(),
})

export const RemoveRegistryInputSchema = z.object({ cid: z.string().min(1), registryId: z.string().min(1), passphrase: z.string().optional() })

export type RegistryProvider = z.infer<typeof RegistryProviderSchema>
export type RegistryStatusInput = z.infer<typeof RegistryStatusInputSchema>
export type ConnectRegistryInput = z.infer<typeof ConnectRegistryInputSchema>
export type RemoveRegistryInput = z.infer<typeof RemoveRegistryInputSchema>

export default { RegistryStatusInputSchema, ConnectRegistryInputSchema, RemoveRegistryInputSchema }
