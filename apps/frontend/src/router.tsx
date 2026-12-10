import { lazy } from "react"
import { createBrowserRouter, createRoutesFromElements, Route, useRouteError } from "react-router-dom"
import Layout from "./layout"
import type ReactError from "./lib/error"
import ReactErrorComponent from "./pages/static/error"
import NotFound from "./pages/static/not-found"

const Dashboard = lazy(() => import("./pages/dynamic/dashboard"))
const Containers = lazy(() => import("./pages/dynamic/containers"))
const Images = lazy(() => import("./pages/dynamic/images"))
const Projects = lazy(() => import("./pages/dynamic/projects"))
const Deployments = lazy(() => import("./pages/dynamic/deployments"))
const NewDeployment = lazy(() => import("./pages/dynamic/new-deployment"))
const Processes = lazy(() => import("./pages/dynamic/processes"))
const Cron = lazy(() => import("./pages/dynamic/cron"))
const NewCron = lazy(() => import("./pages/dynamic/new-cron"))
const Firewall = lazy(() => import("./pages/dynamic/firewall"))
const NewFirewallRule = lazy(() => import("./pages/dynamic/new-firewall-rule"))
const Logs = lazy(() => import("./pages/dynamic/logs"))
const Terminal = lazy(() => import("./pages/dynamic/terminal"))
const Settings = lazy(() => import("./pages/dynamic/settings"))
const AddInstance = lazy(() => import("./pages/dynamic/add-instance"))

const ErrorBoundary = () => {
  const error = useRouteError() as Error
  const err = (error as ReactError).message.split("//")
  if (err.length === 2) return <ReactErrorComponent type="caught" err={error} />
  return <ReactErrorComponent type="uncaught" />
}

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route path="/" errorElement={<ErrorBoundary />}>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="containers" element={<Containers />} />
        <Route path="images" element={<Images />} />
        <Route path="projects" element={<Projects />} />
        <Route path="deployments" element={<Deployments />} />
        <Route path="deployments/new" element={<NewDeployment />} />
        <Route path="processes" element={<Processes />} />
        <Route path="cron" element={<Cron />} />
        <Route path="cron/new" element={<NewCron />} />
        <Route path="cron/:id/edit" element={<NewCron />} />
        <Route path="firewall" element={<Firewall />} />
        <Route path="firewall/new" element={<NewFirewallRule />} />
        <Route path="logs" element={<Logs />} />
        <Route path="terminal" element={<Terminal />} />
        <Route path="settings" element={<Settings />} />
        <Route path="instances/new" element={<AddInstance />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Route>,
  ),
)

export default router
