import { Globe, ShieldAlert, ShieldCheck } from "lucide-react"
import { useState } from "react"
import { Link } from "react-router-dom"
import { toast } from "sonner"
import { Field } from "~/components/extra/field"
import { Select } from "~/components/extra/select"
import { useSetupStatus } from "~/components/extra/setup-gate"
import { Spinner } from "~/components/extra/spinner"
import { Badge } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import type { ServiceConfig } from "./types"
import type { ServiceValidationErrors } from "./validation"

export function ServiceTraefikSection({ service, networkNames, errors, onUpdate }: { service: ServiceConfig; networkNames: string[]; errors: ServiceValidationErrors; onUpdate: <K extends keyof ServiceConfig>(key: K, value: ServiceConfig[K]) => void }) {
  const { status, isLoading, running, failed, output, execute } = useSetupStatus("traefik")
  const [acmeEmail, setAcmeEmail] = useState("")

  const traefikReady = Boolean(status?.traefikRunning)
  const firewallReady = Boolean(status?.ufwInstalled && status?.ufwActive)

  function updateTraefik<K extends keyof ServiceConfig["traefik"]>(key: K, value: ServiceConfig["traefik"][K]) {
    onUpdate("traefik", { ...service.traefik, [key]: value })
  }

  function handleInstallTraefik() {
    if (!acmeEmail.trim()) {
      toast.error("Please enter an ACME email address for Let's Encrypt")
      return
    }
    void execute({ acmeEmail: acmeEmail.trim(), label: "Traefik setup" })
  }

  const routingForm = (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground">
          <Globe className="size-3.5 text-primary" />
          <span>Traefik HTTPS Routing</span>
          {traefikReady && <Badge tone="green">Active</Badge>}
        </div>
        <Label className="flex items-center gap-2 text-xs">
          <Checkbox disabled={!traefikReady} checked={service.traefik.enabled} onCheckedChange={v => updateTraefik("enabled", Boolean(v))} />
          Expose via Traefik
        </Label>
      </div>

      {traefikReady && !service.traefik.enabled ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed bg-muted/20 p-4">
          <div className="flex items-center gap-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-md border border-primary/30 bg-primary/10 text-primary">
              <ShieldCheck className="size-4" />
            </div>
            <div className="space-y-0.5">
              <div className="text-xs font-medium text-foreground">Traefik reverse proxy is running</div>
              <p className="text-xs text-muted-foreground">Enable routing to expose this service on a domain with automatic HTTPS.</p>
            </div>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={() => updateTraefik("enabled", true)}>
            Configure HTTPS routing
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 rounded-lg border bg-muted/20 p-4">
          <div className="grid items-start gap-4 sm:grid-cols-3">
            <Field required label="Domain" error={errors["traefik.domain"]}>
              <Input disabled={!traefikReady} className="font-mono text-xs" placeholder="api.example.com" value={service.traefik.domain} onChange={e => updateTraefik("domain", e.target.value)} />
            </Field>
            <Field required label="Container port" error={errors["traefik.port"]}>
              <Input disabled={!traefikReady} type="number" min={1} max={65535} className="font-mono text-xs" placeholder="3000" value={service.traefik.port} onChange={e => updateTraefik("port", e.target.value)} />
            </Field>
            <Field required label="Traefik network" error={errors["traefik.network"]}>
              <Select className="w-full" label="Traefik network" value={service.traefik.network} onChange={val => updateTraefik("network", val)} options={networkNames} />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <Label className="flex items-center gap-2 text-xs">
              <Checkbox disabled={!traefikReady} checked={service.traefik.redirectHttp} onCheckedChange={v => updateTraefik("redirectHttp", Boolean(v))} />
              Redirect HTTP (80) to HTTPS (443)
            </Label>
            <Label className="flex items-center gap-2 text-xs">
              <Checkbox disabled={!traefikReady} checked={service.traefik.hsts} onCheckedChange={v => updateTraefik("hsts", Boolean(v))} />
              Enable HSTS headers
            </Label>
          </div>
        </div>
      )}
    </div>
  )

  if (traefikReady) return routingForm

  return (
    <div className="relative overflow-hidden rounded-lg">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden select-none opacity-30">
        {routingForm}
      </div>

      <div className="relative z-10 flex min-h-56 items-center justify-center rounded-lg border border-dashed border-amber-500/30 bg-background/75 p-5 backdrop-blur-[2px]">
        <div className="w-full max-w-md space-y-3 text-center">
          <div className="mx-auto flex size-9 items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-400">{isLoading || running ? <Spinner size={16} /> : !firewallReady ? <ShieldAlert className="size-4" /> : <Globe className="size-4" />}</div>
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-foreground">{isLoading ? "Checking Traefik status..." : !firewallReady ? "UFW firewall setup required" : running ? "Installing & starting Traefik..." : failed ? "Traefik setup failed" : "Traefik is not enabled on this server"}</h4>
            <p className="text-xs text-muted-foreground">{!isLoading && !firewallReady ? "Install and enable UFW firewall first before setting up Traefik so HTTP (80) and HTTPS (443) ports can be opened safely." : "Install Traefik reverse proxy with an ACME email to expose services over HTTPS with automatic Let's Encrypt certificates."}</p>
          </div>

          {!isLoading &&
            (!firewallReady ? (
              <div className="pt-1">
                <Button asChild type="button" size="sm" variant="secondary">
                  <Link to="/firewall">Setup Firewall</Link>
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Input type="email" placeholder="you@example.com" className="h-8 w-56 text-xs" disabled={running} value={acmeEmail} onChange={e => setAcmeEmail(e.target.value)} />
                <Button type="button" size="sm" disabled={running} onClick={handleInstallTraefik}>
                  {running && <Spinner size={13} />}
                  {running ? "Installing..." : failed ? "Retry Traefik" : "Install & Enable Traefik"}
                </Button>
              </div>
            ))}

          {output && <pre className="max-h-40 overflow-auto rounded-md border bg-black/40 p-2.5 text-left font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-foreground">{output}</pre>}
        </div>
      </div>
    </div>
  )
}
