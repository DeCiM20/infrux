export interface AutoDeployConfig {
  enabled: boolean
  schedule: string
  autoRollback: boolean
}

export const AUTO_DEPLOY_PRESETS = [{ label: "Every 5 minutes", value: "*/5 * * * *" }, { label: "Every 15 minutes", value: "*/15 * * * *" }, { label: "Every 30 minutes", value: "*/30 * * * *" }, { label: "Every hour", value: "0 * * * *" }, { label: "Every 6 hours", value: "0 */6 * * *" }, { label: "Daily at 03:00 UTC", value: "0 3 * * *" }] as const

export const DEFAULT_AUTO_DEPLOY_CONFIG: AutoDeployConfig = { enabled: false, schedule: "*/15 * * * *", autoRollback: true }
