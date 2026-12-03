import { procedure, router } from "../../trpc.js"
import { deploy, networks } from "./controller.js"
import schema from "./schema.js"

export default router({
  networks: procedure.input(schema.ListNetworksInputSchema).query(networks),
  deploy: procedure.input(schema.DeployStackInputSchema).mutation(deploy),
})
