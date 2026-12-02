import { procedure, router } from "../../trpc.js"
import { run, status } from "./controller.js"
import schema from "./schema.js"

export default router({
  status: procedure.input(schema.SetupStatusInputSchema).query(status),
  run: procedure.input(schema.RunSetupStepInputSchema).mutation(run),
})
