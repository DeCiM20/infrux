import { Ban, ShieldAlert, ShieldCheck, ShieldOff } from "lucide-react"

export type FirewallRuleAction = "allow" | "limit" | "deny" | "reject"
export type FirewallRuleDirection = "in" | "out"
export type FirewallRuleProtocol = "tcp" | "udp" | "any"

export interface FirewallRuleFormState {
  presetId: string
  action: FirewallRuleAction
  direction: FirewallRuleDirection
  port: string
  protocol: FirewallRuleProtocol
  from: string
  comment: string
}

export interface FirewallRuleFormErrors {
  port?: string
  protocol?: string
  from?: string
  comment?: string
}

export interface ServicePreset {
  id: string
  label: string
  port: string
  protocol: FirewallRuleProtocol
  action: FirewallRuleAction
  comment: string
}

export const RULE_ACTIONS: { value: FirewallRuleAction; label: string; icon: typeof ShieldCheck; hint: string }[] = [
  { value: "allow", label: "Allow", icon: ShieldCheck, hint: "Permit matching traffic" },
  { value: "limit", label: "Rate Limit", icon: ShieldAlert, hint: "Throttle repeated connections" },
  { value: "deny", label: "Deny", icon: ShieldOff, hint: "Silently drop packets" },
  { value: "reject", label: "Reject", icon: Ban, hint: "Refuse with error response" },
]

export const SERVICE_PRESETS: ServicePreset[] = [
  { id: "https", label: "HTTPS (443)", port: "443", protocol: "tcp", action: "allow", comment: "HTTPS" },
  { id: "http", label: "HTTP (80)", port: "80", protocol: "tcp", action: "allow", comment: "HTTP" },
  { id: "ssh", label: "SSH (Rate Limit)", port: "22", protocol: "tcp", action: "limit", comment: "SSH" },
  { id: "postgres", label: "PostgreSQL (5432)", port: "5432", protocol: "tcp", action: "allow", comment: "PostgreSQL" },
  { id: "mysql", label: "MySQL (3306)", port: "3306", protocol: "tcp", action: "allow", comment: "MySQL" },
  { id: "redis", label: "Redis (6379)", port: "6379", protocol: "tcp", action: "allow", comment: "Redis" },
  { id: "dns", label: "DNS (53)", port: "53", protocol: "any", action: "allow", comment: "DNS" },
]

export function createInitialRuleState(): FirewallRuleFormState {
  return { presetId: "https", action: "allow", direction: "in", port: "443", protocol: "tcp", from: "any", comment: "HTTPS" }
}
