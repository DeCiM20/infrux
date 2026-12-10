import { procedure, router } from "../../trpc.js"
import { kill, list, ports } from "./controller.js"
import schema from "./schema.js"

export default router({
  list: procedure.input(schema.ListProcessesInputSchema).query(list),
  ports: procedure.input(schema.ListPortsInputSchema).query(ports),
  kill: procedure.input(schema.KillProcessInputSchema).mutation(kill),
})
