import { procedure, router } from "../../trpc.js"
import { create, install, list, logs, remove, run, status, toggle, update } from "./controller.js"
import schema from "./schema.js"

export default router({
  status: procedure.input(schema.InstallCronInputSchema).query(status),
  list: procedure.input(schema.ListCronJobsInputSchema).query(list),
  install: procedure.input(schema.InstallCronInputSchema).mutation(install),
  create: procedure.input(schema.CreateCronJobInputSchema).mutation(create),
  update: procedure.input(schema.UpdateCronJobInputSchema).mutation(update),
  toggle: procedure.input(schema.ToggleCronJobInputSchema).mutation(toggle),
  delete: procedure.input(schema.CronJobIdInputSchema).mutation(remove),
  run: procedure.input(schema.CronJobIdInputSchema).mutation(run),
  logs: procedure.input(schema.CronJobLogsInputSchema).query(logs),
})
