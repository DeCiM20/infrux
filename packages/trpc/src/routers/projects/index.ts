import { procedure, router } from "../../trpc.js"
import { action, create, files, list, read, services, write } from "./controller.js"
import schema from "./schema.js"

export default router({
  list: procedure.input(schema.ListProjectsInputSchema).query(list),
  services: procedure.input(schema.ProjectDetailInputSchema).query(services),
  files: procedure.input(schema.ProjectDetailInputSchema).query(files),
  "file.read": procedure.input(schema.ReadProjectFileInputSchema).query(read),
  "file.write": procedure.input(schema.WriteProjectFileInputSchema).mutation(write),
  action: procedure.input(schema.ProjectActionInputSchema).mutation(action),
  create: procedure.input(schema.CreateProjectInputSchema).mutation(create),
})
