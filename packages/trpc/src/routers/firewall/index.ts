import { procedure, router } from "../../trpc.js"
import { addRule, deleteRule, install, reset, setPolicy, status, toggle } from "./controller.js"
import schema from "./schema.js"

export default router({
  status: procedure.input(schema.FirewallStatusInputSchema).query(status),
  install: procedure.input(schema.InstallFirewallInputSchema).mutation(install),
  toggle: procedure.input(schema.ToggleFirewallInputSchema).mutation(toggle),
  set: procedure.input(schema.SetDefaultPolicyInputSchema).mutation(setPolicy),
  add: procedure.input(schema.AddRuleInputSchema).mutation(addRule),
  delete: procedure.input(schema.DeleteRuleInputSchema).mutation(deleteRule),
  reset: procedure.input(schema.ResetFirewallInputSchema).mutation(reset),
})
