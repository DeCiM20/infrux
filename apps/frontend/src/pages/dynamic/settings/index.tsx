import { useState } from "react"
import { Laptop, Moon, Plus, Save, Sun } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Field } from "~/components/extra/field"
import { PageHeading } from "~/components/extra/page-heading"
import { Panel } from "~/components/extra/panel"
import { Select } from "~/components/extra/select"
import { Badge } from "~/components/extra/status-badge"
import { Button } from "~/components/ui/button"
import { useWorkspace } from "~/context/workspace"

export default function Settings() {
  const navigate = useNavigate()
  const { active, theme, setTheme } = useWorkspace()
  const [poll, setPoll] = useState("30 seconds")
  const [compact, setCompact] = useState(false)

  return (
    <>
      <PageHeading
        title="Settings"
        description="Manage dashboard preferences and server instances."
      >
        <Button variant="default" onClick={() => navigate("/instances/new")}>
          <Plus className="size-4" />
          Add server
        </Button>
      </PageHeading>

      <div className="grid gap-5">
        <Panel
          title="Preferences"
          description="Control how your dashboard refreshes and displays."
        >
          <div className="grid gap-4">
            <Field label="Theme">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "dark", label: "Dark", icon: Moon },
                  { id: "light", label: "Light", icon: Sun },
                  { id: "system", label: "System", icon: Laptop },
                ].map((opt) => {
                  const Icon = opt.icon
                  return (
                    <Button
                      key={opt.id}
                      type="button"
                      variant={theme === opt.id ? "default" : "secondary"}
                      size="sm"
                      onClick={() => setTheme(opt.id)}
                    >
                      <Icon className="size-3.5" />
                      {opt.label}
                    </Button>
                  )
                })}
              </div>
            </Field>

            <Field label="Metrics refresh interval">
              <Select
                value={poll}
                onChange={setPoll}
                options={["10 seconds", "30 seconds", "60 seconds"]}
              />
            </Field>

            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={compact}
                onChange={(e) => setCompact(e.target.checked)}
              />
              Compact table density
            </label>

            <div className="flex justify-end">
              <Button
                type="button"
                variant="secondary"
                onClick={() => toast.success("Preferences saved")}
              >
                <Save className="size-3.5" />
                Save preferences
              </Button>
            </div>
          </div>
        </Panel>

        <Panel
          title="Active workspace"
          description="Current VPS connection summary."
        >
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
            <div>
              <div className="font-medium text-foreground">{active.name}</div>
              <div className="font-mono text-muted-foreground">
                {active.username}@{active.host}:{active.port}
              </div>
            </div>
            <Badge tone="green">Configured</Badge>
          </div>
        </Panel>
      </div>
    </>
  )
}
