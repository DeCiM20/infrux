import { Plug, Save } from "lucide-react"
import type React from "react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Field } from "~/components/extra/field"
import { Modal } from "~/components/extra/modal"
import { Spinner } from "~/components/extra/spinner"
import { Button } from "~/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "~/components/ui/card"
import { Input } from "~/components/ui/input"
import { useWorkspace } from "~/context/workspace"
import { api } from "~/lib/trpc"

export function ServerConnectionCard({ connected, onStatusChange }: { connected: boolean; onStatusChange: () => Promise<unknown> }) {
  const { active, cid, refetchInstances } = useWorkspace()

  const [name, setName] = useState(active.name)
  const [host, setHost] = useState(active.host)
  const [port, setPort] = useState(String(active.port))
  const [username, setUsername] = useState(active.username)
  const [region, setRegion] = useState(active.region ?? "")

  const [passphraseModalOpen, setPassphraseModalOpen] = useState(false)
  const [passphrase, setPassphrase] = useState("")

  useEffect(() => {
    setName(active.name)
    setHost(active.host)
    setPort(String(active.port))
    setUsername(active.username)
    setRegion(active.region ?? "")
  }, [active.id, active.updatedAt, active.name, active.host, active.port, active.username, active.region])

  const mutations = { update: api.instance.update.useMutation(), test: api.instance.test.useMutation() }

  const parsedPort = Number(port)
  const validPort = Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535
  const canSave = Boolean(name.trim() && host.trim() && username.trim() && validPort)

  const isDirty = name.trim() !== active.name || host.trim() !== active.host || parsedPort !== active.port || username.trim() !== active.username || region.trim() !== (active.region ?? "")

  async function runConnectionTest(keyPassphrase?: string) {
    if (!host.trim() || !username.trim() || !validPort) {
      toast.error("Enter a valid host, port, and SSH username before testing")
      return
    }

    try {
      const res = await mutations.test.mutateAsync({ cid, host: host.trim(), port: parsedPort, username: username.trim(), passphrase: keyPassphrase || undefined })
      setPassphraseModalOpen(false)
      setPassphrase("")
      await onStatusChange()
      toast.success(`Connection verified (${res.system} · ${res.latencyMs}ms)`)
    } catch (err) {
      const message = err instanceof Error ? err.message : "SSH connection test failed"
      if (/passphrase is required/i.test(message) && !keyPassphrase) {
        setPassphraseModalOpen(true)
        return
      }
      await onStatusChange()
      toast.error(message)
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!canSave || !isDirty) return

    try {
      await mutations.update.mutateAsync({ cid, name: name.trim(), host: host.trim(), port: parsedPort, username: username.trim(), region: region.trim() })
      await Promise.all([refetchInstances(), onStatusChange()])
      toast.success("Server connection saved")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save server connection")
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="border-b">
          <CardTitle className="text-base">Server connection</CardTitle>
          <CardDescription>How Servix connects to this server.</CardDescription>
          <CardAction>
            <span className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${connected ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400" : "border-border bg-muted/50 text-muted-foreground"}`}>
              <span className={`size-1.5 rounded-full ${connected ? "bg-emerald-400" : "bg-muted-foreground"}`} />
              {connected ? "Connected" : "Disconnected"}
            </span>
          </CardAction>
        </CardHeader>

        <form onSubmit={handleSave}>
          <CardContent className="grid gap-4 pb-6 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Server name">
                <Input required value={name} onChange={e => setName(e.target.value)} placeholder="production-01" />
              </Field>
            </div>

            <Field label="Host / IP address">
              <Input required value={host} onChange={e => setHost(e.target.value)} placeholder="159.69.24.108" />
            </Field>

            <Field label="SSH port">
              <Input required type="number" min={1} max={65535} value={port} onChange={e => setPort(e.target.value)} />
            </Field>

            <Field label="SSH username">
              <Input required value={username} onChange={e => setUsername(e.target.value)} placeholder="deploy" />
            </Field>

            <Field label="Region">
              <Input value={region} onChange={e => setRegion(e.target.value)} placeholder="Falkenstein, DE" />
            </Field>
          </CardContent>

          <CardFooter className="justify-between border-t">
            <Button type="button" variant="outline" disabled={Object.values(mutations).some(m => m.isPending)} onClick={() => runConnectionTest()}>
              {mutations.test.isPending ? <Spinner size={14} /> : <Plug className="size-4" />}
              {mutations.test.isPending ? "Testing..." : "Test connection"}
            </Button>

            <Button type="submit" disabled={!isDirty || !canSave || Object.values(mutations).some(m => m.isPending)}>
              {mutations.update.isPending ? <Spinner size={14} /> : <Save className="size-4" />}
              {mutations.update.isPending ? "Saving..." : "Save changes"}
            </Button>
          </CardFooter>
        </form>
      </Card>

      <Modal
        open={passphraseModalOpen}
        onOpenChange={open => {
          setPassphraseModalOpen(open)
          if (!open) setPassphrase("")
        }}
        title="SSH key passphrase"
        description="This server's private key requires a passphrase to establish a new SSH session."
      >
        <form
          className="grid gap-4"
          onSubmit={e => {
            e.preventDefault()
            runConnectionTest(passphrase)
          }}
        >
          <Field label="Passphrase">
            <Input type="password" required autoFocus placeholder="Enter key passphrase" value={passphrase} onChange={e => setPassphrase(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPassphraseModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!passphrase || mutations.test.isPending}>
              {mutations.test.isPending && <Spinner size={14} />}
              Test connection
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}
