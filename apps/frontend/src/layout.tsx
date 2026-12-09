import { Suspense } from "react"
import { Outlet } from "react-router-dom"
import { Toaster } from "sonner"
import { AppSidebar } from "~/components/extra/app-sidebar"
import { InstanceForm } from "~/components/extra/instance-form"
import { PageHeading } from "~/components/extra/page-heading"
import { TopBar } from "~/components/extra/top-bar"
import { SidebarInset, SidebarProvider } from "~/components/ui/sidebar"
import { TooltipProvider } from "~/components/ui/tooltip"
import { useWorkspace } from "~/context/workspace"
import { WorkspaceProvider } from "~/context/workspace/provider"
import LoadingPage from "~/pages/static/loading"

function LayoutShell() {
  const { instances, loading } = useWorkspace()

  if (loading) return <LoadingPage />

  if (instances.length === 0) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center p-6">
        <div className="flex w-full max-w-2xl flex-col gap-5">
          <PageHeading title="Connect your first server" description="Add a VPS instance using SSH credentials to get started." />
          <InstanceForm onSuccess={() => null} />
        </div>
      </div>
    )
  }

  return (
    <SidebarProvider open={true}>
      <AppSidebar />
      <SidebarInset>
        <TopBar />
        <main className="flex-1 p-6">
          <Suspense fallback={<LoadingPage />}>
            <div className="flex flex-col gap-5">
              <Outlet />
            </div>
          </Suspense>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}

export default function Layout() {
  return (
    <WorkspaceProvider>
      <TooltipProvider>
        <LayoutShell />
        <Toaster />
      </TooltipProvider>
    </WorkspaceProvider>
  )
}
