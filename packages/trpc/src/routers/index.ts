import { router } from "../trpc.js"
import AnalyticsRouter from "./analytics/index.js"
import ContainersRouter from "./containers/index.js"
import InstanceRouter from "./instance/index.js"
import SetupRouter from "./setup/index.js"

export const Router = router({
  analytics: AnalyticsRouter,
  containers: ContainersRouter,
  instance: InstanceRouter,
  setup: SetupRouter,
})

export default Router
