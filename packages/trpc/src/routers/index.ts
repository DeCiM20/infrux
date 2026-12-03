import { router } from "../trpc.js"
import AnalyticsRouter from "./analytics/index.js"
import ContainersRouter from "./containers/index.js"
import ImagesRouter from "./images/index.js"
import InstanceRouter from "./instance/index.js"
import ProjectsRouter from "./projects/index.js"
import RegistryRouter from "./registry/index.js"
import SetupRouter from "./setup/index.js"

export const Router = router({
  analytics: AnalyticsRouter,
  containers: ContainersRouter,
  images: ImagesRouter,
  instance: InstanceRouter,
  projects: ProjectsRouter,
  registry: RegistryRouter,
  setup: SetupRouter,
})

export default Router
