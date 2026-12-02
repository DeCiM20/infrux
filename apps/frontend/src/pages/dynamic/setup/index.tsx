import { Box, Globe, RefreshCw, Shield, Terminal } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Field } from "~/components/extra/field"
import { CheckLine } from "~/components/extra/icons"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { Spinner } from "~/components/extra/spinner"
import { Badge } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { Input } from "~/components/ui/input"
import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"
import { SetupLoader } from "./loader"

type SetupStepId = "bootstrap" | "firewall" | "traefik"

export default function SetupPage() {
  const { active, cid } = useWorkspace()
  const [appsDir, setAppsDir] = useState("/srv/apps")
  const [checkedAppsDir, setCheckedAppsDir] = useState("/srv/apps")
  const [sshPort, setSshPort] = useState(String(active.port))
  const [acmeEmail, setAcmeEmail] = useState("")
  const [activeStep, setActiveStep] = useState<SetupStepId | null>(null)
  const [lastOutput, setLastOutput] = useState<string>("")

  const { data: status, isLoading, isFetching, isError, error, refetch } = api.setup.status.useQuery({ cid, appsDir: checkedAppsDir }, { retry: false })

  const mutation = api.setup.run.useMutation()

  async function executeStep(step: SetupStepId, label: string) {
    if (step === "traefik" && !acmeEmail.trim()) return toast.error("Please enter an ACME email address for Let's Encrypt")

    setActiveStep(step)
    try {
      const res = await mutation.mutateAsync({ cid, step, appsDir, sshPort: Number(sshPort) || active.port, acmeEmail: step === "traefik" ? acmeEmail.trim() : undefined })
      setLastOutput(res.output || `${label} completed successfully.`)
      toast.success(`${label} completed`)
      setCheckedAppsDir(appsDir)
      await refetch()
    } catch (err) {
      const msg = err instanceof Error ? err.message : `${label} failed`
      setLastOutput(msg)
      toast.error(msg)
    } finally {
      setActiveStep(null)
    }
  }

  const running = mutation.isPending

  if (isLoading) return <SetupLoader />

  if (isError || !status) {
    return (
      <>
        <PageHeading title="Server Setup" description={`Optional bootstrap steps for ${active.name} (${active.host}).`}>
          <Button
            variant="secondary"
            onClick={() => {
              setCheckedAppsDir(appsDir)
              refetch()
            }}
            disabled={isFetching}
          >
            <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
            Retry
          </Button>
        </PageHeading>
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">Failed to fetch server setup status: {error?.message ?? "SSH connection error"}</div>
      </>
    )
  }

  const ready = Boolean(status.dockerInstalled && status.essentialsInstalled && status.appsDirExists)

  return (
    <>
      <PageHeading title="Server Setup" description={`Optional bootstrap steps for ${active.name} (${active.host}).`}>
        <Button
          variant="secondary"
          onClick={() => {
            setCheckedAppsDir(appsDir)
            refetch()
          }}
          disabled={isFetching}
        >
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
          Refresh status
        </Button>
      </PageHeading>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 border-b">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Box className="size-4 text-primary" />
              Core Server Bootstrap
            </CardTitle>
            <CardDescription>Installs Docker &amp; Compose, essential tools (curl, git, jq, envsubst), and creates the apps working directory.</CardDescription>
          </div>
          <Badge tone={ready ? "green" : "neutral"}>{isLoading ? "Checking..." : ready ? "Ready" : "Incomplete"}</Badge>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap gap-4">
            <CheckLine>Docker: {status?.dockerInstalled ? status.dockerVersion || "Installed" : "Not installed"}</CheckLine>
            <CheckLine>Essential tools: {status?.essentialsInstalled ? "Installed" : "Missing"}</CheckLine>
            <CheckLine>Apps directory: {status?.appsDirExists ? "Ready" : "Not created"}</CheckLine>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-full max-w-sm">
              <Field label="Applications directory">
                <Input className="font-mono text-xs" disabled={ready || running} value={appsDir} onChange={e => setAppsDir(e.target.value)} />
              </Field>
            </div>
            <Button disabled={running || ready} onClick={() => executeStep("bootstrap", "Core server bootstrap")}>
              {activeStep === "bootstrap" && <Spinner size={14} />}
              {ready ? "Already configured" : "Run bootstrap"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2 border-b">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Shield className="size-4 text-primary" />
                UFW Firewall
              </CardTitle>
              <CardDescription>Denies incoming by default, allows SSH, HTTP (80), and HTTPS (443), and enables UFW.</CardDescription>
            </div>
            <Badge tone={status?.ufwActive ? "green" : "neutral"}>{isLoading ? "Checking..." : status?.ufwActive ? "Active" : "Inactive"}</Badge>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-28">
              <Field label="SSH port">
                <Input type="number" min={1} max={65535} disabled={status.ufwActive || running} value={sshPort} onChange={e => setSshPort(e.target.value)} />
              </Field>
            </div>
            <Button size="sm" disabled={running || Boolean(status?.ufwActive)} onClick={() => executeStep("firewall", "UFW firewall setup")}>
              {activeStep === "firewall" && <Spinner size={13} />}
              {status?.ufwActive ? "Already active" : "Enable UFW"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2 border-b">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Globe className="size-4 text-primary" />
                Traefik Reverse Proxy
              </CardTitle>
              <CardDescription>Creates Docker networks (web, internal), traefik.yml &amp; acme.json (0600), and starts traefik:v3.6.14.</CardDescription>
            </div>
            <Badge tone={status?.traefikRunning ? "green" : "neutral"}>{isLoading ? "Checking..." : status?.traefikRunning ? "Running" : "Not running"}</Badge>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0 flex-1">
              <Field label="Let's Encrypt (ACME) email">
                <Input type="email" placeholder="admin@example.com" disabled={status.traefikRunning || running} value={acmeEmail} onChange={e => setAcmeEmail(e.target.value)} />
              </Field>
            </div>
            <Button size="sm" disabled={running || !status?.dockerInstalled || Boolean(status?.traefikRunning)} onClick={() => executeStep("traefik", "Traefik setup")}>
              {activeStep === "traefik" && <Spinner size={13} />}
              {status?.traefikRunning ? "Already running" : "Deploy Traefik"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {lastOutput && (
        <Panel
          title="Execution output"
          description="Stdout and stderr from the last setup command."
          actions={
            <Button size="sm" variant="ghost" onClick={() => setLastOutput("")}>
              Clear
            </Button>
          }
        >
          <pre className="max-h-72 overflow-auto rounded-md border bg-background p-3 font-mono text-xs whitespace-pre-wrap text-foreground">
            <span className="mb-1 inline-flex items-center gap-1.5 text-muted-foreground">
              <Terminal size={12} />
              Remote output
            </span>
            {"\n"}
            {lastOutput}
          </pre>
        </Panel>
      )}
    </>
  )
}
