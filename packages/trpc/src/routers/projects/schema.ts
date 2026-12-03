import { z } from "zod"

const safeAppsDir = z.string().min(1).regex(/^\/[a-zA-Z0-9/_-]+$/, "Invalid apps directory").default("/srv/apps")
const safeProjectName = z.string().min(1).regex(/^[a-zA-Z0-9_.-]+$/, "Invalid project name")
const safeRelPath = z.string().min(1).refine(p => !p.startsWith("/") && !p.includes("..") && !p.includes("\\"), "Invalid relative file path")

export const ListProjectsInputSchema = z.object({ cid: z.string().min(1), appsDir: safeAppsDir, force: z.boolean().optional() })

export const ProjectDetailInputSchema = z.object({ cid: z.string().min(1), appsDir: safeAppsDir, project: safeProjectName })

export const ReadProjectFileInputSchema = z.object({ cid: z.string().min(1), appsDir: safeAppsDir, project: z.object({ name: safeProjectName, path: safeRelPath }) })

export const WriteProjectFileInputSchema = z.object({ cid: z.string().min(1), appsDir: safeAppsDir, project: z.object({ name: safeProjectName, path: safeRelPath }), content: z.string() })

export const ProjectActionInputSchema = z.object({ cid: z.string().min(1), appsDir: safeAppsDir, project: safeProjectName, action: z.enum(["start", "stop", "restart", "down"]) })

export const CreateProjectInputSchema = z.object({ cid: z.string().min(1), appsDir: safeAppsDir, project: safeProjectName, composeContent: z.string().min(1) })

export type ListProjectsInput = z.infer<typeof ListProjectsInputSchema>
export type ProjectDetailInput = z.infer<typeof ProjectDetailInputSchema>
export type ReadProjectFileInput = z.infer<typeof ReadProjectFileInputSchema>
export type WriteProjectFileInput = z.infer<typeof WriteProjectFileInputSchema>
export type ProjectActionInput = z.infer<typeof ProjectActionInputSchema>
export type CreateProjectInput = z.infer<typeof CreateProjectInputSchema>

export default { ListProjectsInputSchema, ProjectDetailInputSchema, ReadProjectFileInputSchema, WriteProjectFileInputSchema, ProjectActionInputSchema, CreateProjectInputSchema }
