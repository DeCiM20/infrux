import { Panel } from '~/components/extra/panel'
import { Button } from '~/components/ui/button'
import { cn } from '~/lib/utils'
import { type FirewallRuleAction, type FirewallRuleFormState, RULE_ACTIONS, SERVICE_PRESETS, type ServicePreset } from './types'

export function RulePresetsCard({ state, sshPort, onApplyPreset, onChangeAction }: { state: FirewallRuleFormState; sshPort: number; onApplyPreset: (preset: ServicePreset) => void; onChangeAction: (action: FirewallRuleAction) => void }) {
	return (
		<Panel title="Rule Type & Presets" description="Choose how UFW handles matching traffic or start from a common service preset.">
			<div className="space-y-5">
				<div className="space-y-2">
					<span className="text-xs font-medium text-muted-foreground">Quick service presets</span>
					<div className="flex flex-wrap gap-2">
						{SERVICE_PRESETS.map((preset) => (
							<Button key={preset.id} type="button" size="sm" variant={state.presetId === preset.id ? 'default' : 'outline'} onClick={() => onApplyPreset(preset)}>
								{preset.id === 'ssh' ? `SSH (${sshPort})` : preset.label}
							</Button>
						))}
					</div>
				</div>

				<div className="space-y-2">
					<span className="text-xs font-medium text-muted-foreground">Rule action</span>
					<div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
						{RULE_ACTIONS.map((item) => {
							const Icon = item.icon
							const selected = state.action === item.value
							return (
								<button
									key={item.value}
									type="button"
									onClick={() => onChangeAction(item.value)}
									className={cn('flex flex-col items-start gap-1.5 rounded-lg border p-3 text-left transition-colors', selected ? 'border-primary bg-primary/10 text-foreground' : 'border-border bg-background/40 text-muted-foreground hover:bg-muted/40 hover:text-foreground')}
								>
									<div className="flex items-center gap-2 text-xs font-semibold">
										<Icon className={cn('size-4', selected ? 'text-primary' : 'text-muted-foreground')} />
										<span>{item.label}</span>
									</div>
									<span className="text-[11px] leading-snug text-muted-foreground">{item.hint}</span>
								</button>
							)
						})}
					</div>
				</div>
			</div>
		</Panel>
	)
}
