import { procedure, router } from "../../trpc.js"
import { connect, remove, status } from "./controller.js"
import schema from "./schema.js"

export default router({
  status: procedure.input(schema.RegistryStatusInputSchema).query(status),
  connect: procedure.input(schema.ConnectRegistryInputSchema).mutation(connect),
  remove: procedure.input(schema.RemoveRegistryInputSchema).mutation(remove),
})
