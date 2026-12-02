import { z } from "zod"

const safeContainerRef = z.string().min(1).regex(/^[a-zA-Z0-9_.-]+$/, "Invalid container ID or name")

export const ListContainersInputSchema = z.object({ cid: z.string().min(1), force: z.boolean().optional() })

export const InspectContainerInputSchema = z.object({ cid: z.string().min(1), containerId: safeContainerRef })

export const ContainerActionInputSchema = z.object({ cid: z.string().min(1), containerId: safeContainerRef, action: z.enum(["start", "stop", "restart", "delete"]) })

export const BulkContainerActionInputSchema = z.object({ cid: z.string().min(1), containerIds: z.array(safeContainerRef).min(1), action: z.enum(["start", "stop", "restart"]) })

export const CreateContainerInputSchema = z.object({ cid: z.string().min(1), name: z.string().min(1).regex(/^[a-zA-Z0-9_.-]+$/, "Invalid container name"), image: z.string().min(1).regex(/^[a-zA-Z0-9_./:@-]+$/, "Invalid image reference"), ports: z.string().regex(/^[0-9.:,-]*$/, "Invalid port mapping").optional() })

export const ContainerLogsInputSchema = z.object({ cid: z.string().min(1), containerId: safeContainerRef.optional(), tail: z.number().int().min(1).max(1000).default(200) })

export type ListContainersInput = z.infer<typeof ListContainersInputSchema>
export type InspectContainerInput = z.infer<typeof InspectContainerInputSchema>
export type ContainerActionInput = z.infer<typeof ContainerActionInputSchema>
export type BulkContainerActionInput = z.infer<typeof BulkContainerActionInputSchema>
export type CreateContainerInput = z.infer<typeof CreateContainerInputSchema>
export type ContainerLogsInput = z.infer<typeof ContainerLogsInputSchema>

export default { ListContainersInputSchema, InspectContainerInputSchema, ContainerActionInputSchema, BulkContainerActionInputSchema, CreateContainerInputSchema, ContainerLogsInputSchema }
