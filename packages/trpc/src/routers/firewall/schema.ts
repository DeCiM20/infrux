import { z } from 'zod'

// Port can be 'any', a single port (1-65535), or a range (start:end)
const portRegex = /^(any|([1-9][0-9]{0,4})(:[1-9][0-9]{0,4})?)$/

// Allow IPv4, IPv6, CIDR notation, or 'any'
const ipOrCidrRegex = /^(any|[0-9a-fA-F:.]+(\/[0-9]{1,3})?)$/

// Restrict comments to safe characters for shell execution
const commentRegex = /^[a-zA-Z0-9 _.:/-]*$/

function isValidPortRange(value: string): boolean {
	if (value === 'any') return true
	const match = /^([1-9][0-9]{0,4})(?::([1-9][0-9]{0,4}))?$/.exec(value)
	if (!match) return false
	const start = Number(match[1])
	if (start < 1 || start > 65535) return false
	if (match[2]) {
		const end = Number(match[2])
		if (end < 1 || end > 65535 || end <= start) return false
	}
	return true
}

export const FirewallActionSchema = z.enum(['allow', 'deny', 'reject', 'limit'])
export const FirewallDirectionSchema = z.enum(['in', 'out'])
export const FirewallProtocolSchema = z.enum(['any', 'tcp', 'udp'])
export const FirewallPolicySchema = z.enum(['allow', 'deny', 'reject'])
export const FirewallPolicyDirectionSchema = z.enum(['incoming', 'outgoing'])

export const FirewallStatusInputSchema = z.object({
	cid: z.string().min(1),
	force: z.boolean().optional(),
})

export const InstallFirewallInputSchema = z.object({
	cid: z.string().min(1),
})

export const ToggleFirewallInputSchema = z.object({
	cid: z.string().min(1),
	enabled: z.boolean(),
})

export const SetDefaultPolicyInputSchema = z.object({
	cid: z.string().min(1),
	direction: FirewallPolicyDirectionSchema,
	policy: FirewallPolicySchema,
})

export const AddRuleInputSchema = z
	.object({
		cid: z.string().min(1),
		action: FirewallActionSchema,
		direction: FirewallDirectionSchema.default('in'),
		port: z.string().trim().min(1, 'Port is required').max(20).regex(portRegex, 'Enter a valid port (e.g. 80), range (8000:8080), or any').refine(isValidPortRange, 'Port numbers must be between 1 and 65535 (and range end > start)'),
		protocol: FirewallProtocolSchema.default('tcp'),
		from: z.string().trim().max(64).regex(ipOrCidrRegex, 'Enter a valid IP, CIDR (e.g. 10.0.0.0/8), or any').optional().default('any'),
		comment: z.string().trim().max(80).regex(commentRegex, 'Comment contains unsupported characters').optional(),
	})
	.refine((data) => !(data.port.includes(':') && data.protocol === 'any'), {
		message: 'Port ranges require a specific protocol (TCP or UDP)',
		path: ['protocol'],
	})

export const DeleteRuleInputSchema = z.object({
	cid: z.string().min(1),
	ruleNumber: z.number().int().min(1).max(10000),
})

export const ResetFirewallInputSchema = z.object({
	cid: z.string().min(1),
})

export type FirewallAction = z.infer<typeof FirewallActionSchema>
export type FirewallDirection = z.infer<typeof FirewallDirectionSchema>
export type FirewallProtocol = z.infer<typeof FirewallProtocolSchema>
export type FirewallPolicy = z.infer<typeof FirewallPolicySchema>
export type FirewallPolicyDirection = z.infer<typeof FirewallPolicyDirectionSchema>
export type FirewallStatusInput = z.infer<typeof FirewallStatusInputSchema>
export type InstallFirewallInput = z.infer<typeof InstallFirewallInputSchema>
export type ToggleFirewallInput = z.infer<typeof ToggleFirewallInputSchema>
export type SetDefaultPolicyInput = z.infer<typeof SetDefaultPolicyInputSchema>
export type AddRuleInput = z.infer<typeof AddRuleInputSchema>
export type DeleteRuleInput = z.infer<typeof DeleteRuleInputSchema>
export type ResetFirewallInput = z.infer<typeof ResetFirewallInputSchema>

export default {
	FirewallStatusInputSchema,
	InstallFirewallInputSchema,
	ToggleFirewallInputSchema,
	SetDefaultPolicyInputSchema,
	AddRuleInputSchema,
	DeleteRuleInputSchema,
	ResetFirewallInputSchema,
}
