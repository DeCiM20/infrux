import { z } from "zod"

const safeImageRef = z.string().min(1).regex(/^[a-zA-Z0-9_./:-]+$/, "Invalid image reference")

export const ListImagesInputSchema = z.object({ cid: z.string().min(1), force: z.boolean().optional() })

export const PullImageInputSchema = z.object({ cid: z.string().min(1), repository: safeImageRef, tag: z.string().min(1).regex(/^[a-zA-Z0-9_.-]+$/, "Invalid tag").default("latest") })

export const RemoveImageInputSchema = z.object({ cid: z.string().min(1), imageId: z.string().min(1).regex(/^[a-zA-Z0-9:_-]+$/, "Invalid image ID") })

export const PruneImagesInputSchema = z.object({ cid: z.string().min(1) })

export type ListImagesInput = z.infer<typeof ListImagesInputSchema>
export type PullImageInput = z.infer<typeof PullImageInputSchema>
export type RemoveImageInput = z.infer<typeof RemoveImageInputSchema>
export type PruneImagesInput = z.infer<typeof PruneImagesInputSchema>

export default { ListImagesInputSchema, PullImageInputSchema, RemoveImageInputSchema, PruneImagesInputSchema }
