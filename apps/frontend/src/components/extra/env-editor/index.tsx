import { FileText, Plus, Trash2, Upload } from "lucide-react"
import type React from "react"
import { useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"

export type EnvVarPair = {
  id: string
  key: string
  value: string
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function createEnvVarPair(key = "", value = ""): EnvVarPair {
  return { id: uid(), key, value }
}

export function parseEnvFile(content: string): EnvVarPair[] {
  const pairs: EnvVarPair[] = []

  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim()
    if (!trimmed || trimmed.startsWith("#")) continue

    const line = trimmed.startsWith("export ") ? trimmed.slice(7).trim() : trimmed
    const eqIndex = line.indexOf("=")
    if (eqIndex <= 0) continue

    const key = line.slice(0, eqIndex).trim()
    let value = line.slice(eqIndex + 1).trim()

    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1)
    else {
      const commentIdx = value.indexOf(" #")
      if (commentIdx !== -1) value = value.slice(0, commentIdx).trim()
    }

    if (key) pairs.push(createEnvVarPair(key, value))
  }

  return pairs
}

export function serializeEnvVars(vars: EnvVarPair[]): string {
  return `${vars.filter(v => v.key.trim()).map(v => `${v.key.trim()}=${v.value}`).join("\n")}\n`
}

export function EnvEditor({ envFile, envVars, errors, onChange }: { envFile: string; envVars: EnvVarPair[]; errors?: Record<string, string>; onChange: (next: EnvVarPair[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  async function importFile(file: File) {
    const text = await file.text()
    const parsed = parseEnvFile(text)
    if (parsed.length === 0) {
      toast.error("No valid KEY=VALUE entries found in that file")
      return
    }

    const merged = new Map(envVars.filter(v => v.key.trim()).map(v => [v.key.trim(), v]))
    for (const item of parsed) merged.set(item.key, item)

    onChange([...merged.values()])
    toast.success(`Imported ${parsed.length} variable${parsed.length === 1 ? "" : "s"} from ${file.name}`)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) importFile(file)
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) importFile(file)
    e.target.value = ""
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground">
          <div className="flex items-center justify-center size-8 bg-secondary rounded-sm ">
            <FileText className="size-3.5 text-muted-foreground" />
          </div>
          Environment variables
          <span className="font-mono text-[11px] font-normal text-muted-foreground">({envFile.trim() || ".env"})</span>
        </div>
        <div className="flex items-center gap-2">
          {envVars.length > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange([])} className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive">
              Clear
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => onChange([...envVars, createEnvVarPair()])}>
            <Plus className="size-3.5" />
            Add variable
          </Button>
        </div>
      </div>

      <button
        type="button"
        onDragOver={e => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`flex min-h-28 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-6 py-6 text-center text-xs transition-colors ${dragging ? "border-primary bg-primary/5" : "border-border bg-muted/20 hover:border-muted-foreground/40"}`}
      >
        <div className="flex size-9 items-center justify-center rounded-md border bg-muted text-muted-foreground">
          <Upload className="size-4" />
        </div>
        <div className="space-y-0.5 text-muted-foreground">
          <p className="font-medium text-foreground">
            Drag &amp; drop a <span className="font-mono">.env</span> file here, or click to browse
          </p>
          <p>Variables are extracted locally into key-value pairs.</p>
        </div>
      </button>
      <input ref={inputRef} type="file" accept=".env,.env.*,text/plain" className="hidden" onChange={handleFileSelect} />

      {envVars.length > 0 && (
        <div className="grid gap-2">
          {envVars.map(item => {
            const err = errors?.[`env.${item.id}`]
            return (
              <div key={item.id} className="grid gap-1">
                <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_36px]">
                  <Input aria-invalid={Boolean(err)} className="font-mono text-xs" placeholder="KEY" value={item.key} onChange={e => onChange(envVars.map(v => (v.id === item.id ? { ...v, key: e.target.value } : v)))} />
                  <Input className="font-mono text-xs" placeholder="value" value={item.value} onChange={e => onChange(envVars.map(v => (v.id === item.id ? { ...v, value: e.target.value } : v)))} />
                  <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove variable" onClick={() => onChange(envVars.filter(v => v.id !== item.id))} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
                {err && <p className="text-xs text-destructive">{err}</p>}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
