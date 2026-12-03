import { procedure, router } from "../../trpc.js"
import { add, disconnect, list, remove, status, test, update } from "./controller.js"
import schema from "./schema.js"

export default router({
  add: procedure.input(schema.AddServerInputSchema).mutation(add),
  list: procedure.query(list),
  status: procedure.input(schema.ConnectionStatusInputSchema).query(status),
  update: procedure.input(schema.UpdateServerInputSchema).mutation(update),
  test: procedure.input(schema.TestConnectionInputSchema).mutation(test),
  disconnect: procedure.input(schema.DisconnectServerInputSchema).mutation(disconnect),
  remove: procedure.input(schema.RemoveServerInputSchema).mutation(remove),
})
