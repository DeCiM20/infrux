import { Save } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { EnvEditor, type EnvVarPair, parseEnvFile, serializeEnvVars } from "~/components/extra/env-editor"
import { Select } from "~/components/extra/select"
import { Spinner } from "~/components/extra/spinner"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { api } from "~/lib/trpc"

export function ProjectEnvTab({ cid, project, files }: { cid: string; project: string; files?: string[] }) {
  const utils = api.useUtils()

  const envFiles = useMemo(() => {
    const found = (files ?? []).filter(f => /(^|\/)\.env(\.|$)/.test(f))
    return found.length > 0 ? found : [".env"]
  }, [files])

  const [selectedFile, setSelectedFile] = useState(envFiles[0] ?? ".env")
  const [customFile, setCustomFile] = useState("")
  const [envVars, setEnvVars] = useState<EnvVarPair[]>([])

  const targetFile = customFile.trim() || selectedFile

  useEffect(() => {
    if (!envFiles.includes(selectedFile)) setSelectedFile(envFiles[0] ?? ".env")
  }, [envFiles, selectedFile])

  const fileExistsOnServer = (files ?? []).includes(targetFile)

  const { data, isLoading } = api.projects["file.read"].useQuery(
    { cid, project: { name: project, path: targetFile } },
    { enabled: Boolean(cid && targetFile && fileExistsOnServer), retry: false },
  )

  useEffect(() => {
    if (!fileExistsOnServer) {
      setEnvVars([])
      return
    }
    if (data?.content !== undefined) setEnvVars(parseEnvFile(data.content))
  }, [fileExistsOnServer, data?.content])

  const writeMutation = api.projects["file.write"].useMutation()

  async function handleSave() {
    if (!targetFile) {
      toast.error("Specify an env file name")
      return
    }
    try {
      await writeMutation.mutateAsync({
        cid,
        project: { name: project, path: targetFile },
        content: serializeEnvVars(envVars),
      })
      await Promise.all([
        utils.projects.files.invalidate({ cid, project }),
        utils.projects["file.read"].invalidate({ cid, project: { name: project, path: targetFile } }),
      ])
      toast.success(`Saved ${targetFile}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to save ${targetFile}`)
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select className="w-44 font-mono text-xs" label="Env file" value={selectedFile} onChange={val => { setSelectedFile(val); setCustomFile("") }} options={envFiles} />
          <Input
            className="w-44 font-mono text-xs"
            placeholder="Or new file (.env.prod)"
            value={customFile}
            onChange={e => setCustomFile(e.target.value)}
          />
        </div>

        <Button type="button" size="sm" disabled={writeMutation.isPending || isLoading} onClick={handleSave}>
          {writeMutation.isPending ? <Spinner size={14} /> : <Save className="size-3.5" />}
          {writeMutation.isPending ? "Saving..." : "Save environment"}
        </Button>
      </div>

      {fileExistsOnServer && isLoading ? (
        <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
          <Spinner size={14} />
          Loading {targetFile}...
        </div>
      ) : (
        <EnvEditor envFile={targetFile} envVars={envVars} onChange={setEnvVars} />
      )}
    </div>
  )
}
