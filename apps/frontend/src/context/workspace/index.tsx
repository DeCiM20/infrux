import { createContext, useContext } from "react"
import type { RouterOutputsClient } from "~/lib/trpc"

export type Page = "Overview" | "Containers" | "Images" | "Projects" | "Deployments" | "Processes" | "Cron" | "Firewall" | "Logs" | "Terminal" | "Settings"

export const PAGE_ROUTES: Record<Page, string> = { Overview: "/", Containers: "/containers", Images: "/images", Projects: "/projects", Deployments: "/deployments", Processes: "/processes", Cron: "/cron", Firewall: "/firewall", Logs: "/logs", Terminal: "/terminal", Settings: "/settings" }
export const ROUTE_PAGES: Record<string, Page> = { "/": "Overview", "/containers": "Containers", "/images": "Images", "/projects": "Projects", "/deployments": "Deployments", "/processes": "Processes", "/cron": "Cron", "/firewall": "Firewall", "/logs": "Logs", "/terminal": "Terminal", "/settings": "Settings" }

export type InstanceItem = RouterOutputsClient["instance"]["list"][number]

export type ThemeMode = "dark" | "light" | "system"

export type Workspace = {
  instances: InstanceItem[]
  loading: boolean
  refetchInstances: () => Promise<unknown>
  cid: string
  setCid: (cid: string) => void
  active: InstanceItem
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
}

export const WorkspaceContext = createContext<Workspace | null>(null)

export function useWorkspace() {
  const context = useContext(WorkspaceContext)
  if (!context) throw new Error("Workspace provider is missing")
  return context
}
