import { procedure, router } from "../../trpc.js"
import { deploy, list, networks, rollback } from "./controller.js"
import schema from "./schema.js"

export default router({
  list: procedure.input(schema.ListDeploymentsInputSchema).query(list),
  networks: procedure.input(schema.ListNetworksInputSchema).query(networks),
  deploy: procedure.input(schema.DeployStackInputSchema).mutation(deploy),
  rollback: procedure.input(schema.RollbackDeploymentInputSchema).mutation(rollback),
})
