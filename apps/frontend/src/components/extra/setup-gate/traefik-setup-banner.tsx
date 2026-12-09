import { Globe, ShieldAlert } from "lucide-react"
import { useState } from "react"
import { Link } from "react-router-dom"
import { toast } from "sonner"
import { Panel } from "~/components/extra/panel"
import { Spinner } from "~/components/extra/spinner"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { useSetupStatus } from "./use-setup-status"

export function TraefikSetupBanner() {
  const { status, running, failed, output, execute } = useSetupStatus("traefik")
  const [acmeEmail, setAcmeEmail] = useState("")

  if (!status || status.traefikRunning) return null

  const firewallReady = status.ufwInstalled && status.ufwActive

  function handleSetup() {
    if (!firewallReady) return
    if (!acmeEmail.trim()) {
      toast.error("Please enter an ACME email address for Let's Encrypt")
      return
    }
    void execute({ acmeEmail: acmeEmail.trim(), label: "Traefik setup" })
  }

  if (!firewallReady) {
    return (
      <Panel className="border-amber-500/30 bg-amber-500/5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <ShieldAlert size={16} className="mt-0.5 shrink-0 text-amber-400" />
            <div className="space-y-0.5">
              <div className="font-medium text-foreground">UFW firewall must be set up before Traefik</div>
              <p className="text-muted-foreground">Install and enable UFW on the Firewall page first so HTTP (80) and HTTPS (443) ports can be opened safely.</p>
            </div>
          </div>
          <Button asChild size="sm" variant="secondary">
            <Link to="/firewall">Setup Firewall</Link>
          </Button>
        </div>
      </Panel>
    )
  }

  return (
    <Panel className="border-amber-500/30 bg-amber-500/5 py-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <Globe size={16} className="mt-0.5 shrink-0 text-amber-400" />
            <div className="space-y-0.5">
              <div className="font-medium text-foreground">{running ? "Setting up Traefik reverse proxy..." : failed ? "Traefik setup failed" : "Traefik reverse proxy is not running"}</div>
              <p className="text-muted-foreground">Configure an ACME email to provision automatic Let&apos;s Encrypt HTTPS certificates and open ports 80 &amp; 443.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Input type="email" placeholder="you@example.com" className="h-8 w-56 text-xs" disabled={running} value={acmeEmail} onChange={e => setAcmeEmail(e.target.value)} />
            <Button size="sm" variant="secondary" disabled={running} onClick={handleSetup}>
              {running ? <Spinner size={13} /> : <Globe size={13} />}
              {running ? "Setting up..." : failed ? "Retry Traefik" : "Setup Traefik"}
            </Button>
          </div>
        </div>

        {output && <pre className="max-h-48 overflow-auto rounded-md border bg-black/40 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground">{output}</pre>}
      </div>
    </Panel>
  )
}
