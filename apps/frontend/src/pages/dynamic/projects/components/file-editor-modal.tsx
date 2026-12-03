import { Save } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Modal } from "~/components/extra/modal"
import { Spinner } from "~/components/extra/spinner"
import { Button } from "~/components/ui/button"
import { api } from "~/lib/trpc"

export function FileEditorModal({ cid, target, onClose }: { cid: string; target: { name: string; path: string } | null; onClose: () => void }) {
  const [content, setContent] = useState("")
  const mutation = api.projects["file.write"].useMutation()

  const { data: file, isLoading } = api.projects["file.read"].useQuery({ cid, project: { name: target?.name ?? "", path: target?.path ?? "" } }, { enabled: Boolean(target), retry: false })

  useEffect(() => {
    if (file) setContent(file.content)
  }, [file])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!target) return
    try {
      await mutation.mutateAsync({ cid, project: { name: target.name, path: target.path }, content })
      toast.success(`Saved ${target.path}`)
      onClose()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save file")
    }
  }

  return (
    <Modal open={Boolean(target)} onOpenChange={open => !open && onClose()} title={target ? `${target.name} / ${target.path}` : "File"}>
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Spinner size={20} />
        </div>
      ) : (
        <form onSubmit={handleSave} className="grid gap-4">
          <textarea rows={14} className="w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" value={content} onChange={e => setContent(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="default" disabled={mutation.isPending}>
              {mutation.isPending ? <Spinner size={14} /> : <Save size={14} />}
              Save file
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
