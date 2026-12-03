import { z } from "zod"

const safeContainerRef = z.string().min(1).regex(/^[a-zA-Z0-9_.-]+$/, "Invalid container ID or name")
const safeContainerPath = z.string().trim().min(1).refine(p => p.startsWith("/") && !p.includes("..") && !p.includes("\0") && !p.includes("'") && !p.includes('"'), "Invalid container path")

export const ListContainersInputSchema = z.object({ cid: z.string().min(1), force: z.boolean().optional() })

export const InspectContainerInputSchema = z.object({ cid: z.string().min(1), containerId: safeContainerRef })

export const ContainerActionInputSchema = z.object({ cid: z.string().min(1), containerId: safeContainerRef, action: z.enum(["start", "stop", "restart", "delete"]) })

export const BulkContainerActionInputSchema = z.object({ cid: z.string().min(1), containerIds: z.array(safeContainerRef).min(1), action: z.enum(["start", "stop", "restart"]) })

export const ContainerLogsInputSchema = z.object({ cid: z.string().min(1), containerId: safeContainerRef.optional(), tail: z.number().int().min(1).max(1000).default(200) })

export const ContainerFilesInputSchema = z.object({ cid: z.string().min(1), containerId: safeContainerRef, path: safeContainerPath.default("/") })
export const ReadContainerFileInputSchema = z.object({ cid: z.string().min(1), containerId: safeContainerRef, path: safeContainerPath })
export const WriteContainerFileInputSchema = z.object({ cid: z.string().min(1), containerId: safeContainerRef, path: safeContainerPath, content: z.string() })

export type ListContainersInput = z.infer<typeof ListContainersInputSchema>
export type InspectContainerInput = z.infer<typeof InspectContainerInputSchema>
export type ContainerActionInput = z.infer<typeof ContainerActionInputSchema>
export type BulkContainerActionInput = z.infer<typeof BulkContainerActionInputSchema>
export type ContainerLogsInput = z.infer<typeof ContainerLogsInputSchema>
export type ContainerFilesInput = z.infer<typeof ContainerFilesInputSchema>
export type ReadContainerFileInput = z.infer<typeof ReadContainerFileInputSchema>
export type WriteContainerFileInput = z.infer<typeof WriteContainerFileInputSchema>

export default { ListContainersInputSchema, InspectContainerInputSchema, ContainerActionInputSchema, BulkContainerActionInputSchema, ContainerLogsInputSchema, ContainerFilesInputSchema, ReadContainerFileInputSchema, WriteContainerFileInputSchema }
