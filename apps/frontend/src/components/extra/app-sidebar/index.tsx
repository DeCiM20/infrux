import { Activity, Box, Boxes, Check, ChevronsUpDown, Clock, FolderClosed, LayoutDashboard, Plus, Rocket, Server, Settings, Shield, SquareTerminal, Terminal } from "lucide-react"
import { useLocation, useNavigate } from "react-router-dom"
import { Logo } from "~/components/extra/logo"
import { Badge } from "~/components/ui/badge"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "~/components/ui/dropdown-menu"
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "~/components/ui/sidebar"
import { PAGE_ROUTES, type Page, ROUTE_PAGES, useWorkspace } from "~/context/workspace"

const navigation: { title: Page; icon: typeof LayoutDashboard }[] = [{ title: "Overview", icon: LayoutDashboard }, { title: "Containers", icon: Box }, { title: "Images", icon: Boxes }, { title: "Projects", icon: FolderClosed }, { title: "Deployments", icon: Rocket }, { title: "Processes", icon: Activity }, { title: "Cron", icon: Clock }, { title: "Firewall", icon: Shield }, { title: "Logs", icon: Terminal }, { title: "Terminal", icon: SquareTerminal }, { title: "Settings", icon: Settings }]

export function AppSidebar() {
  const location = useLocation()
  const routerNavigate = useNavigate()
  const { active, instances, cid, setCid } = useWorkspace()
  const activePage = ROUTE_PAGES[location.pathname] ?? "Overview"

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="gap-6 px-4">
        <div className="flex items-center h-12">
          <Logo className="group-data-[collapsible=icon]:hidden text-[1.2rem]" />
          <Logo iconOnly size={22} className="hidden group-data-[collapsible=icon]:inline-flex place-self-center" />
        </div>

        <div className="space-y-2 group-data-[collapsible=icon]:hidden">
          <div className="flex items-center justify-between px-0.5 font-medium tracking-wider text-muted-foreground uppercase">
            <span className="text-[10px]">Workspace</span>
            <Badge variant="outline" className="text-[9px]">
              LOCAL
            </Badge>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className="flex w-full items-center justify-between gap-2 rounded-lg border border-sidebar-border bg-sidebar-accent/40 p-2 text-left transition-colors hover:bg-sidebar-accent">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="relative flex size-8 shrink-0 items-center justify-center rounded-md border border-sidebar-border bg-background text-muted-foreground">
                    <Server className="size-4" />
                    <span className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full border border-background bg-primary" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-sidebar-foreground">{active.name}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {active.username}@{active.host}
                    </div>
                  </div>
                </div>
                <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width)">
              {instances.map(inst => (
                <DropdownMenuItem key={inst.id} onSelect={() => setCid(inst.id)} className="gap-2">
                  <Server className="size-4 text-muted-foreground" />
                  <span className="truncate">{inst.name}</span>
                  {inst.id === cid && <Check className="ml-auto size-4" />}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => routerNavigate("/instances/new")} className="gap-2">
                <Plus className="size-4" />
                <span>Add a server</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 mt-6">
        <SidebarGroup>
          <SidebarGroupLabel>Infrastructure</SidebarGroupLabel>
          <SidebarMenu className="gap-2">
            {navigation.map(item => {
              const Icon = item.icon
              const isActive = activePage === item.title
              return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton className="py-5" isActive={isActive} tooltip={item.title} onClick={() => routerNavigate(PAGE_ROUTES[item.title])}>
                    <Icon />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-3 group-data-[collapsible=icon]:hidden">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">SSH :{active.port}</span>
          <span className="font-mono text-xs text-muted-foreground">{active.host}</span>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}
