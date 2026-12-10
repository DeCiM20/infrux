import { router } from '../trpc.js'
import AnalyticsRouter from './analytics/index.js'
import ContainersRouter from './containers/index.js'
import CronRouter from './cron/index.js'
import DeploymentsRouter from './deployments/index.js'
import FirewallRouter from './firewall/index.js'
import ImagesRouter from './images/index.js'
import InstanceRouter from './instance/index.js'
import ProcessesRouter from './processes/index.js'
import ProjectsRouter from './projects/index.js'
import RegistryRouter from './registry/index.js'
import SetupRouter from './setup/index.js'

export const Router = router({
	analytics: AnalyticsRouter,
	containers: ContainersRouter,
	cron: CronRouter,
	deployments: DeploymentsRouter,
	firewall: FirewallRouter,
	images: ImagesRouter,
	instance: InstanceRouter,
	processes: ProcessesRouter,
	projects: ProjectsRouter,
	registry: RegistryRouter,
	setup: SetupRouter,
})

export default Router
