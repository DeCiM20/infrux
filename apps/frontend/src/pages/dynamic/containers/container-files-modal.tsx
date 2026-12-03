import { ArrowLeft, ArrowUp, FileText, Folder, RefreshCw, Save } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Spinner } from "~/components/extra/spinner"
import { Button } from "~/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "~/components/ui/dialog"
import { Input } from "~/components/ui/input"
import { api } from "~/lib/trpc"

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function parentPath(p: string): string {
  if (p === "/" || !p) return "/"
  const clean = p.replace(/\/+$/, "")
  const idx = clean.lastIndexOf("/")
  return idx <= 0 ? "/" : clean.slice(0, idx)
}

export function ContainerFilesModal({ cid, containerName, open, onOpenChange }: { cid: string; containerName: string | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [currentPath, setCurrentPath] = useState("/")
  const [pathInput, setPathInput] = useState("/")
  const [editingFile, setEditingFile] = useState<string | null>(null)
  const [fileContent, setFileContent] = useState("")

  useEffect(() => {
    if (open) {
      setCurrentPath("/")
      setPathInput("/")
      setEditingFile(null)
      setFileContent("")
    }
  }, [open])

  const { data: dirs, isLoading: isDirLoading, isFetching, isError: isDirError, error: dirError, refetch } = api.containers.files.useQuery({ cid, containerId: containerName ?? "", path: currentPath }, { enabled: Boolean(open && cid && containerName && !editingFile), retry: false })

  const { data: files, isLoading: isFileLoading, isError: isFileError, error: fileError } = api.containers["file.read"].useQuery({ cid, containerId: containerName ?? "", path: editingFile ?? "/" }, { enabled: Boolean(open && cid && containerName && editingFile), retry: false })

  useEffect(() => {
    if (files?.content !== undefined) setFileContent(files.content)
  }, [files?.content])

  const writeMutation = api.containers["file.write"].useMutation()

  function navigateTo(nextPath: string) {
    const clean = nextPath.trim() || "/"
    setEditingFile(null)
    setCurrentPath(clean.startsWith("/") ? clean : `/${clean}`)
    setPathInput(clean.startsWith("/") ? clean : `/${clean}`)
  }

  async function handleSaveFile() {
    if (!containerName || !editingFile) return
    try {
      await writeMutation.mutateAsync({ cid, containerId: containerName, path: editingFile, content: fileContent })
      toast.success(`Saved ${editingFile}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save file")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-mono text-sm">Container files · {containerName}</DialogTitle>
          <DialogDescription>Browse directories and edit text files inside the running container.</DialogDescription>
        </DialogHeader>

        {editingFile ? (
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditingFile(null)}>
                  <ArrowLeft className="size-3.5" />
                  Back
                </Button>
                <span className="font-mono text-xs text-muted-foreground">{editingFile}</span>
              </div>
              <Button type="button" size="sm" disabled={isFileLoading || isFileError || writeMutation.isPending} onClick={handleSaveFile}>
                {writeMutation.isPending ? <Spinner size={14} /> : <Save className="size-3.5" />}
                {writeMutation.isPending ? "Saving..." : "Save"}
              </Button>
            </div>

            {isFileLoading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
                <Spinner size={16} />
                Reading file...
              </div>
            ) : isFileError ? (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">{fileError?.message ?? "Failed to read file"}</div>
            ) : (
              <>
                {files?.truncated && <p className="text-xs text-amber-400">Showing first 256 KB only. Saving will overwrite with the displayed content.</p>}
                <textarea rows={16} value={fileContent} onChange={e => setFileContent(e.target.value)} className="w-full rounded-md border bg-muted/30 p-3 font-mono text-xs leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" />
              </>
            )}
          </div>
        ) : (
          <div className="grid gap-3">
            <form
              className="flex items-center gap-2"
              onSubmit={e => {
                e.preventDefault()
                navigateTo(pathInput)
              }}
            >
              <Button type="button" variant="outline" size="icon-sm" disabled={currentPath === "/"} aria-label="Parent directory" onClick={() => navigateTo(parentPath(currentPath))}>
                <ArrowUp className="size-3.5" />
              </Button>
              <Input className="h-8 font-mono text-xs" value={pathInput} onChange={e => setPathInput(e.target.value)} />
              <Button type="submit" variant="secondary" size="sm">
                Go
              </Button>
              <Button type="button" variant="outline" size="icon-sm" disabled={isFetching} aria-label="Refresh directory" onClick={() => refetch()}>
                <RefreshCw className={`size-3.5 ${isFetching ? "animate-spin" : ""}`} />
              </Button>
            </form>

            {isDirError ? (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">{dirError?.message ?? "Failed to list directory"}</div>
            ) : isDirLoading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
                <Spinner size={16} />
                Loading {currentPath}...
              </div>
            ) : (dirs?.entries.length ?? 0) === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">Empty directory.</p>
            ) : (
              <div className="max-h-96 divide-y overflow-y-auto rounded-md border">
                {dirs?.entries.map(entry => (
                  <button key={entry.path} type="button" onClick={() => (entry.type === "dir" ? navigateTo(entry.path) : setEditingFile(entry.path))} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors hover:bg-muted/60">
                    <span className="flex min-w-0 items-center gap-2 font-mono">
                      {entry.type === "dir" ? <Folder className="size-3.5 shrink-0 text-primary" /> : <FileText className="size-3.5 shrink-0 text-muted-foreground" />}
                      <span className="truncate text-foreground">{entry.name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{entry.type === "dir" ? "DIR" : formatBytes(entry.size)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
