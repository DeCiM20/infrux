import { procedure, router } from "../../trpc.js"
import { action, bulk, files, inspect, list, logs, read, write } from "./controller.js"
import schema from "./schema.js"

export default router({
  list: procedure.input(schema.ListContainersInputSchema).query(list),
  inspect: procedure.input(schema.InspectContainerInputSchema).query(inspect),
  logs: procedure.input(schema.ContainerLogsInputSchema).query(logs),
  files: procedure.input(schema.ContainerFilesInputSchema).query(files),
  "file.read": procedure.input(schema.ReadContainerFileInputSchema).query(read),
  "file.write": procedure.input(schema.WriteContainerFileInputSchema).mutation(write),
  action: procedure.input(schema.ContainerActionInputSchema).mutation(action),
  bulk: procedure.input(schema.BulkContainerActionInputSchema).mutation(bulk),
})
