import { z } from "zod"

export const ListProcessesInputSchema = z.object({ cid: z.string().min(1), force: z.boolean().default(false) })
export const ListPortsInputSchema = z.object({ cid: z.string().min(1), force: z.boolean().default(false) })
export const KillProcessInputSchema = z.object({ cid: z.string().min(1), pid: z.number().int().min(2), signal: z.enum(["TERM", "KILL"]).default("TERM") })

export type ListProcessesInput = z.infer<typeof ListProcessesInputSchema>
export type ListPortsInput = z.infer<typeof ListPortsInputSchema>
export type KillProcessInput = z.infer<typeof KillProcessInputSchema>

export default { ListProcessesInputSchema, ListPortsInputSchema, KillProcessInputSchema }
