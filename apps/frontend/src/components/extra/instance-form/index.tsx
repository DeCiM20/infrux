import { Server } from "lucide-react"
import type React from "react"
import { useState } from "react"
import { toast } from "sonner"
import { Field } from "~/components/extra/field"
import { Panel } from "~/components/extra/panel"
import { Spinner } from "~/components/extra/spinner"
import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"

export function InstanceForm({ onSuccess }: { onSuccess: () => void }) {
  const { refetchInstances, setCid } = useWorkspace()

  const [name, setName] = useState("")
  const [host, setHost] = useState("")
  const [port, setPort] = useState("22")
  const [username, setUsername] = useState("root")
  const [key, setKey] = useState({ private: "", public: "" })
  const [knownHosts, setKnownHosts] = useState("")
  const [passphraseRequired, setPassphraseRequired] = useState(false)
  const [passphrase, setPassphrase] = useState("")
  const [verifyConnection, setVerifyConnection] = useState(true)

  const mutation = api.instance.add.useMutation()

  async function submit(e: React.SubmitEvent) {
    e.preventDefault()
    try {
      const result = await mutation.mutateAsync({ name: name.trim(), host: host.trim(), port: Number(port) || 22, username: username.trim(), privateKey: key.private.trim(), publicKey: key.public.trim() || undefined, knownHosts: knownHosts.trim(), passphraseRequired, passphrase: passphraseRequired ? passphrase : undefined, verifyConnection })
      await refetchInstances()
      setCid(result.connection.id)
      toast.success(result.verified ? `Connected and added ${result.connection.name}` : `Added ${result.connection.name}`)
      onSuccess()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add server instance")
    }
  }

  return (
    <Panel title="Server connection details" description="Provide your VPS SSH credentials and verified host key to connect.">
      <form className="grid gap-4" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Server name">
            <Input required placeholder="production-01" value={name} onChange={e => setName(e.target.value)} />
          </Field>
          <Field label="Host / IP address">
            <Input required placeholder="159.69.24.108" value={host} onChange={e => setHost(e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="SSH username">
            <Input required placeholder="ubuntu" value={username} onChange={e => setUsername(e.target.value)} />
          </Field>
          <Field label="SSH port">
            <Input required type="number" min={1} max={65535} value={port} onChange={e => setPort(e.target.value)} />
          </Field>
        </div>

        <Field label="Private SSH key (id_ed25519)" hint="Stored securely on disk with 0600 permissions and never exposed to the frontend.">
          <textarea required rows={4} placeholder="-----BEGIN OPENSSH PRIVATE KEY-----" className="w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" value={key.private} onChange={e => setKey(prev => ({ ...prev, private: e.target.value }))} />
        </Field>

        <Field label="Public SSH key (optional)">
          <Input className="font-mono text-xs" placeholder="ssh-ed25519 AAAA..." value={key.public} onChange={e => setKey(prev => ({ ...prev, public: e.target.value }))} />
        </Field>

        <Field label="Verified host key (known_hosts)" hint="Paste the server's ssh-keyscan line. Unknown or changed fingerprints are rejected.">
          <textarea required rows={2} placeholder="159.69.24.108 ssh-ed25519 AAAA..." className="w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" value={knownHosts} onChange={e => setKnownHosts(e.target.value)} />
        </Field>

        <div className="flex flex-wrap items-center gap-6 pt-1">
          <Label className="flex items-center gap-2 text-xs">
            <Checkbox checked={passphraseRequired} onCheckedChange={v => setPassphraseRequired(Boolean(v))} />
            Private key requires a passphrase
          </Label>
          <Label className="flex items-center gap-2 text-xs">
            <Checkbox checked={verifyConnection} onCheckedChange={v => setVerifyConnection(Boolean(v))} />
            Verify SSH connection before saving
          </Label>
        </div>

        {passphraseRequired && (
          <Field label="Key passphrase" hint="Used only for initial verification; never persisted to disk.">
            <Input type="password" required placeholder="Enter key passphrase" value={passphrase} onChange={e => setPassphrase(e.target.value)} />
          </Field>
        )}

        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? <Spinner /> : <Server className="size-4" />}
            {mutation.isPending ? "Connecting..." : "Connect server"}
          </Button>
        </div>
      </form>
    </Panel>
  )
}
