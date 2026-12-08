import { ArrowLeft, ShieldPlus } from "lucide-react"
import type React from "react"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { PageHeading } from "~/components/extra/page-heading"
import { Spinner } from "~/components/extra/spinner"
import { Button } from "~/components/ui/button"
import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"
import { RulePresetsCard } from "./rule-presets-card"
import { RuleTargetCard } from "./rule-target-card"
import { createInitialRuleState, type FirewallRuleFormState, type ServicePreset } from "./types"
import { buildRulePreview, validateRuleForm } from "./validation"

export default function NewFirewallRulePage() {
  const navigate = useNavigate()
  const utils = api.useUtils()
  const { active, cid } = useWorkspace()
  const sshPort = active.port || 22

  const mutation = api.firewall.add.useMutation()

  const [state, setState] = useState<FirewallRuleFormState>(() => createInitialRuleState())
  const [submitted, setSubmitted] = useState(false)

  const errors = useMemo(() => validateRuleForm(state, sshPort), [state, sshPort])
  const shownErrors = submitted ? errors : {}
  const commandPreview = useMemo(() => buildRulePreview(state), [state])

  function updateField<K extends keyof FirewallRuleFormState>(key: K, value: FirewallRuleFormState[K]) {
    setState(prev => ({ ...prev, [key]: value }))
  }

  function handleApplyPreset(preset: ServicePreset) {
    setState(prev => ({ ...prev, presetId: preset.id, action: preset.action, direction: "in", port: preset.id === "ssh" ? String(sshPort) : preset.port, protocol: preset.protocol, comment: preset.comment }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitted(true)

    const firstError = Object.values(errors)[0]
    if (firstError) {
      toast.error(firstError)
      return
    }

    try {
      await mutation.mutateAsync({ cid, action: state.action, direction: state.direction, port: state.port.trim(), protocol: state.protocol, from: state.from.trim() || "any", comment: state.comment.trim() || undefined })
      await utils.firewall.status.invalidate({ cid })
      toast.success("Firewall rule added")
      navigate("/firewall")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add firewall rule")
    }
  }

  return (
    <>
      <PageHeading title="New firewall rule" description={`Add a UFW rule on ${active.name} (${active.host}).`}>
        <Button type="button" variant="outline" onClick={() => navigate("/firewall")}>
          <ArrowLeft className="size-4" />
          Back to firewall
        </Button>
      </PageHeading>

      <form onSubmit={handleSubmit} className="grid gap-4">
        <RulePresetsCard state={state} sshPort={sshPort} onApplyPreset={handleApplyPreset} onChangeAction={action => updateField("action", action)} />

        <RuleTargetCard state={state} errors={shownErrors} commandPreview={commandPreview} onUpdate={updateField} />

        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="secondary" disabled={mutation.isPending} onClick={() => navigate("/firewall")}>
            Cancel
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? <Spinner size={14} /> : <ShieldPlus className="size-4" />}
            {mutation.isPending ? "Adding rule..." : "Add firewall rule"}
          </Button>
        </div>
      </form>
    </>
  )
}
