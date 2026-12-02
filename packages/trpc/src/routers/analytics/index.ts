import { procedure, router } from "../../trpc.js"
import { metrics } from "./controller.js"
import schema from "./schema.js"

export default router({
  metrics: procedure.input(schema.MetricInputSchema).query(metrics),
})
