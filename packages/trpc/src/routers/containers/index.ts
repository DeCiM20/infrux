import { procedure, router } from "../../trpc.js"
import { action, bulk, create, inspect, list, logs } from "./controller.js"
import schema from "./schema.js"

export default router({
  list: procedure.input(schema.ListContainersInputSchema).query(list),
  inspect: procedure.input(schema.InspectContainerInputSchema).query(inspect),
  logs: procedure.input(schema.ContainerLogsInputSchema).query(logs),
  action: procedure.input(schema.ContainerActionInputSchema).mutation(action),
  bulk: procedure.input(schema.BulkContainerActionInputSchema).mutation(bulk),
  create: procedure.input(schema.CreateContainerInputSchema).mutation(create),
})
