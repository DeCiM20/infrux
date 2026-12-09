import { Moon, Sun } from "lucide-react"
import { useLocation } from "react-router-dom"
import { Status } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Separator } from "~/components/ui/separator"
import { SidebarTrigger } from "~/components/ui/sidebar"
import { ROUTE_PAGES, useWorkspace } from "~/context/workspace"

export function TopBar() {
  const location = useLocation()
  const { active, theme, setTheme } = useWorkspace()
  const activePage = ROUTE_PAGES[location.pathname] ?? "Overview"

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b bg-background px-4">
      <div className="flex items-center gap-2 text-xs">
        <SidebarTrigger className="md:hidden" />
        <Separator orientation="vertical" className="h-4 md:hidden" />
        <span className="text-muted-foreground">{active.name}</span>
        <span className="text-muted-foreground">/</span>
        <span className="font-medium">{activePage}</span>
      </div>

      <div className="flex items-center gap-2">
        <Status status="SSH ready" />
        <Button variant="ghost" size="icon-sm" aria-label="Switch theme" onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
          {theme === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}
        </Button>
      </div>
    </header>
  )
}
