import { Field } from "~/components/extra/field"
import { Panel } from "~/components/extra/panel"
import { Select } from "~/components/extra/select"
import { Input } from "~/components/ui/input"
import type { FirewallRuleDirection, FirewallRuleFormErrors, FirewallRuleFormState, FirewallRuleProtocol } from "./types"

export function RuleTargetCard({ state, errors, commandPreview, onUpdate }: { state: FirewallRuleFormState; errors: FirewallRuleFormErrors; commandPreview: string; onUpdate: <K extends keyof FirewallRuleFormState>(key: K, value: FirewallRuleFormState[K]) => void }) {
  return (
    <Panel title="Traffic & Target" description="Specify the port, protocol, direction, and source address for this rule.">
      <div className="grid gap-4">
        <div className="grid items-start gap-4 sm:grid-cols-3">
          <Field label="Direction" required>
            <Select
              value={state.direction}
              onChange={v => onUpdate("direction", v as FirewallRuleDirection)}
              className="w-full"
              options={[{ value: "in", label: "Inbound (IN)" }, { value: "out", label: "Outbound (OUT)" }]}
            />
          </Field>

          <Field label="Port or Range" required error={errors.port} hint="Single port (443), range (8000:8080), or any">
            <Input
              className="font-mono text-xs"
              placeholder="443"
              value={state.port}
              onChange={e => {
                onUpdate("presetId", "custom")
                onUpdate("port", e.target.value)
              }}
            />
          </Field>

          <Field label="Protocol" required error={errors.protocol}>
            <Select
              value={state.protocol}
              onChange={v => {
                onUpdate("presetId", "custom")
                onUpdate("protocol", v as FirewallRuleProtocol)
              }}
              className="w-full"
              options={[{ value: "tcp", label: "TCP" }, { value: "udp", label: "UDP" }, { value: "any", label: "TCP & UDP (Any)" }]}
            />
          </Field>
        </div>

        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Field label="Source IP / CIDR" error={errors.from} hint="Use 'any' for all addresses, or an IP/CIDR like 10.0.0.0/8">
            <Input className="font-mono text-xs" placeholder="any" value={state.from} onChange={e => onUpdate("from", e.target.value)} />
          </Field>

          <Field label="Comment" error={errors.comment} hint="Optional label shown alongside the rule">
            <Input placeholder="e.g. Traefik HTTPS" value={state.comment} maxLength={80} onChange={e => onUpdate("comment", e.target.value)} />
          </Field>
        </div>

        <div className="rounded-md border bg-muted/30 px-3 py-2.5">
          <div className="text-[10px] font-medium tracking-wider text-muted-foreground uppercase">UFW Command Preview</div>
          <code className="mt-1 block font-mono text-xs text-foreground">{commandPreview}</code>
        </div>
      </div>
    </Panel>
  )
}
