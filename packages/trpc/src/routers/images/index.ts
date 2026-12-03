import { procedure, router } from "../../trpc.js"
import { list, prune, pull, remove } from "./controller.js"
import schema from "./schema.js"

export default router({
  list: procedure.input(schema.ListImagesInputSchema).query(list),
  pull: procedure.input(schema.PullImageInputSchema).mutation(pull),
  remove: procedure.input(schema.RemoveImageInputSchema).mutation(remove),
  prune: procedure.input(schema.PruneImagesInputSchema).mutation(prune),
})
