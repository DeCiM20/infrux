import { useState } from "react"
import { toast } from "sonner"
import { Field } from "~/components/extra/field"
import { Modal } from "~/components/extra/modal"
import { Spinner } from "~/components/extra/spinner"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { api } from "~/lib/trpc"

export function CreateProjectModal({ cid, open, onOpenChange, onCreated }: { cid: string; open: boolean; onOpenChange: (open: boolean) => void; onCreated: () => Promise<void> }) {
  const [name, setName] = useState("")
  const [compose, setCompose] = useState("services:\n  app:\n    image: nginx:alpine\n")
  const mutation = api.projects.create.useMutation()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || !compose.trim()) return
    try {
      await mutation.mutateAsync({ cid, project: name.trim(), composeContent: compose })
      toast.success(`Created project ${name.trim()}`)
      onOpenChange(false)
      setName("")
      await onCreated()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create project")
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="New Compose project">
      <form onSubmit={handleSubmit} className="grid gap-4">
        <Field label="Project folder name">
          <Input required placeholder="my-app" value={name} onChange={e => setName(e.target.value)} />
        </Field>
        <Field label="docker-compose.yml">
          <textarea required rows={8} className="w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" value={compose} onChange={e => setCompose(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" variant="default" disabled={mutation.isPending}>
            {mutation.isPending && <Spinner size={14} />}
            Create
          </Button>
        </div>
      </form>
    </Modal>
  )
}
