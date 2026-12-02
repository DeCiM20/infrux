import { procedure, router } from "../../trpc.js"
import { add, list, remove, test } from "./controller.js"
import schema from "./schema.js"

export default router({
  add: procedure.input(schema.AddServerInputSchema).mutation(add),
  list: procedure.query(list),
  test: procedure.input(schema.TestConnectionInputSchema).mutation(test),
  remove: procedure.input(schema.RemoveServerInputSchema).mutation(remove),
})
