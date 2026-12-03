import { Check, Monitor, Moon, Sun } from "lucide-react"
import { toast } from "sonner"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card"
import { type ThemeMode, useWorkspace } from "~/context/workspace"

const THEME_OPTIONS: { id: ThemeMode; label: string; icon: typeof Moon }[] = [{ id: "dark", label: "Dark", icon: Moon }, { id: "light", label: "Light", icon: Sun }, { id: "system", label: "System", icon: Monitor }]

function ThemePreview({ mode }: { mode: ThemeMode }) {
  if (mode === "dark") {
    return (
      <div className="flex h-20 w-full overflow-hidden rounded-md border border-zinc-800 bg-zinc-950 p-1.5">
        <div className="mr-1.5 w-8 shrink-0 rounded-sm bg-zinc-900" />
        <div className="flex flex-1 flex-col gap-1.5">
          <div className="grid flex-1 grid-cols-2 gap-1.5">
            <div className="rounded-sm border border-zinc-800 bg-zinc-900" />
            <div className="rounded-sm border border-zinc-800 bg-zinc-900" />
          </div>
          <div className="h-5 rounded-sm border border-zinc-800 bg-zinc-900" />
        </div>
      </div>
    )
  }

  if (mode === "light") {
    return (
      <div className="flex h-20 w-full overflow-hidden rounded-md border border-zinc-200 bg-white p-1.5">
        <div className="mr-1.5 w-8 shrink-0 rounded-sm bg-zinc-100" />
        <div className="flex flex-1 flex-col gap-1.5">
          <div className="grid flex-1 grid-cols-2 gap-1.5">
            <div className="rounded-sm border border-zinc-200 bg-zinc-50" />
            <div className="rounded-sm border border-zinc-200 bg-zinc-50" />
          </div>
          <div className="h-5 rounded-sm border border-zinc-200 bg-zinc-50" />
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex h-20 w-full overflow-hidden rounded-md border border-zinc-700">
      <div className="flex w-1/2 overflow-hidden bg-zinc-950 p-1.5 pr-0">
        <div className="mr-1.5 w-7 shrink-0 rounded-sm bg-zinc-900" />
        <div className="flex flex-1 flex-col gap-1.5">
          <div className="flex-1 rounded-l-sm border border-r-0 border-zinc-800 bg-zinc-900" />
          <div className="h-5 rounded-l-sm border border-r-0 border-zinc-800 bg-zinc-900" />
        </div>
      </div>
      <div className="flex w-1/2 overflow-hidden bg-white p-1.5 pl-0">
        <div className="flex flex-1 flex-col gap-1.5 pl-1.5">
          <div className="flex-1 rounded-r-sm border border-zinc-200 bg-zinc-50" />
          <div className="h-5 rounded-r-sm border border-zinc-200 bg-zinc-50" />
        </div>
      </div>
    </div>
  )
}

export function PreferencesCard() {
  const { theme, setTheme } = useWorkspace()

  function handleThemeChange(next: ThemeMode) {
    setTheme(next)
    toast.success(`Theme set to ${next}`)
  }

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="text-base">Preferences</CardTitle>
        <CardDescription>Make your workspace feel like home.</CardDescription>
      </CardHeader>

      <CardContent className="grid gap-6">
        <div className="grid gap-3">
          <div className="text-sm font-medium text-foreground">Appearance</div>
          <div className="grid gap-3 sm:grid-cols-3">
            {THEME_OPTIONS.map(opt => {
              const Icon = opt.icon
              const selected = theme === opt.id
              return (
                <button key={opt.id} type="button" aria-pressed={selected} onClick={() => handleThemeChange(opt.id)} className={`flex flex-col gap-2.5 rounded-lg border p-2.5 text-left transition-colors ${selected ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "border-border bg-card hover:border-muted-foreground/40"}`}>
                  <ThemePreview mode={opt.id} />
                  <div className="flex items-center justify-between px-0.5">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                      <Icon className="size-3.5 text-muted-foreground" />
                      {opt.label}
                    </span>
                    {selected && <Check className="size-3.5 text-primary" />}
                  </div>
                </button>
              )
            })}
          </div>
          <p className="text-xs text-muted-foreground">Choose a theme for the entire workspace.</p>
        </div>
      </CardContent>
    </Card>
  )
}
