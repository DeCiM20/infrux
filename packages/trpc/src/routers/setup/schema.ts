import { z } from "zod"

export const SetupStepSchema = z.enum(["bootstrap", "firewall", "traefik"])

export const SetupStatusInputSchema = z.object({ cid: z.string().min(1), appsDir: z.string().min(1).default("/srv/apps") })

export const RunSetupStepInputSchema = z.object({
  cid: z.string().min(1),
  step: SetupStepSchema,
  appsDir: z.string().min(1).regex(/^\/[a-zA-Z0-9/_-]+$/, "Must be an absolute Unix path").default("/srv/apps"),
  sshPort: z.number().int().min(1).max(65535).default(22),
  acmeEmail: z.string().email().optional(),
  passphrase: z.string().optional(),
})

export type SetupStep = z.infer<typeof SetupStepSchema>
export type SetupStatusInput = z.infer<typeof SetupStatusInputSchema>
export type RunSetupStepInput = z.infer<typeof RunSetupStepInputSchema>

export default { SetupStatusInputSchema, RunSetupStepInputSchema }
