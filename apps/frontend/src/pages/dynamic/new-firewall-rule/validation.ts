import type { FirewallRuleFormErrors, FirewallRuleFormState } from "./types"

const PORT_REGEX = /^(any|([1-9][0-9]{0,4})(:[1-9][0-9]{0,4})?)$/
const IP_OR_CIDR_REGEX = /^(any|[0-9a-fA-F:.]+(\/[0-9]{1,3})?)$/
const COMMENT_REGEX = /^[a-zA-Z0-9 _.:/-]*$/

function isValidPortRange(value: string): boolean {
  if (value === "any") return true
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

function portMatches(portSpec: string, targetPort: number): boolean {
  if (portSpec === "any") return true
  const [startStr, endStr] = portSpec.split(":")
  const start = Number(startStr)
  if (!endStr) return start === targetPort
  const end = Number(endStr)
  return targetPort >= start && targetPort <= end
}

export function validateRuleForm(state: FirewallRuleFormState, sshPort?: number): FirewallRuleFormErrors {
  const out: FirewallRuleFormErrors = {}
  const port = state.port.trim()
  const from = state.from.trim() || "any"
  const comment = state.comment.trim()

  if (!port) out.port = "Port is required"
  else if (!PORT_REGEX.test(port) || !isValidPortRange(port)) out.port = "Enter a valid port (1–65535), range (8000:8080), or any"
  else if (port.includes(":") && state.protocol === "any") out.protocol = "Port ranges require a specific protocol (TCP or UDP)"
  else if (sshPort && state.direction === "in" && (state.action === "deny" || state.action === "reject") && (state.protocol === "any" || state.protocol === "tcp") && portMatches(port, sshPort)) out.port = `Cannot ${state.action} inbound TCP traffic on active SSH port ${sshPort}`

  if (!IP_OR_CIDR_REGEX.test(from)) out.from = "Enter a valid IP, CIDR (e.g. 10.0.0.0/8), or any"

  if (comment.length > 80) out.comment = "Comment must be 80 characters or fewer"
  else if (!COMMENT_REGEX.test(comment)) out.comment = "Comment contains unsupported characters"

  return out
}

export function buildRulePreview(state: FirewallRuleFormState): string {
  const port = state.port.trim() || "<port>"
  const from = state.from.trim() || "any"
  const comment = state.comment.trim()

  return ["ufw", state.action, state.direction, state.protocol !== "any" ? `proto ${state.protocol}` : null, `from ${from}`, "to any", port !== "any" ? `port ${port}` : null, comment ? `comment '${comment}'` : null].filter(Boolean).join(" ")
}
