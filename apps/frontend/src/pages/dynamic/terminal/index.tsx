import { History, Plus, SquareTerminal, Trash2, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { CountPill } from "~/components/extra/count-pill"
import { PageHeading } from "~/components/extra/page-heading"
import { PtyTerminal } from "~/components/extra/pty-terminal"
import { Button } from "~/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card"
import { useWorkspace } from "~/context/workspace"

type TerminalSession = {
  id: string
  title: string
}

const MAX_HISTORY = 100
const MAX_SESSIONS = 5

function uid(): string {
  return Math.random().toString(36).slice(2, 9)
}

function loadHistory(cid: string): string[] {
  if (!cid) return []
  try {
    const raw = localStorage.getItem(`infrux-cmd-history:${cid}`)
    return raw ? (JSON.parse(raw) as string[]) : []
  } catch {
    return []
  }
}

export default function TerminalPage() {
  const { active, cid } = useWorkspace()

  const [sessions, setSessions] = useState<TerminalSession[]>([{ id: "session-1", title: "Session 1" }])
  const [activeId, setActiveId] = useState("session-1")
  const [historyOpen, setHistoryOpen] = useState(true)
  const [history, setHistory] = useState<string[]>(() => loadHistory(cid))

  const injectorsRef = useRef<Record<string, ((text: string) => void) | null>>({})

  useEffect(() => {
    setHistory(loadHistory(cid))
  }, [cid])

  function recordCommand(cmd: string) {
    setHistory(prev => {
      const next = [cmd, ...prev.filter(c => c !== cmd)].slice(0, MAX_HISTORY)
      if (cid) localStorage.setItem(`infrux-cmd-history:${cid}`, JSON.stringify(next))
      return next
    })
  }

  function clearHistory() {
    setHistory([])
    if (cid) localStorage.removeItem(`infrux-cmd-history:${cid}`)
  }

  function addSession() {
    if (sessions.length >= MAX_SESSIONS) {
      toast.error(`Maximum of ${MAX_SESSIONS} terminal sessions allowed`)
      return
    }
    const num = sessions.length + 1
    const next: TerminalSession = { id: uid(), title: `Session ${num}` }
    setSessions(prev => [...prev, next])
    setActiveId(next.id)
  }

  function closeSession(id: string) {
    if (sessions.length <= 1) return
    const next = sessions.filter(s => s.id !== id)
    setSessions(next)
    if (activeId === id && next[0]) setActiveId(next[0].id)
  }

  function runFromHistory(cmd: string) {
    injectorsRef.current[activeId]?.(`${cmd}\r`)
  }

  return (
    <>
      <PageHeading title="Terminal" description={`Interactive SSH sessions on ${active.username}@${active.host}:${active.port}.`}>
        <Button type="button" variant="outline" onClick={() => setHistoryOpen(prev => !prev)}>
          <History className="size-4" />
          {historyOpen ? "Hide history" : "Command history"}
        </Button>
        <Button type="button" disabled={sessions.length >= MAX_SESSIONS} onClick={addSession}>
          <Plus className="size-4" />
          New session
          <CountPill value={`${sessions.length}/${MAX_SESSIONS}`} className="bg-primary-foreground/15 text-primary-foreground" />
        </Button>
      </PageHeading>

      <div className={`grid gap-4 ${historyOpen ? "lg:grid-cols-[minmax(0,1fr)_280px]" : ""}`}>
        <div className="grid min-w-0 gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {sessions.map(s => {
              const selected = s.id === activeId
              return (
                <div key={s.id} className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors ${selected ? "border-primary bg-primary/10 text-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}>
                  <button type="button" onClick={() => setActiveId(s.id)} className="inline-flex items-center gap-1.5 font-medium">
                    <SquareTerminal className="size-3.5 text-primary" />
                    {s.title}
                  </button>
                  {sessions.length > 1 && (
                    <button type="button" aria-label={`Close ${s.title}`} onClick={() => closeSession(s.id)} className="rounded p-0.5 hover:bg-muted">
                      <X className="size-3" />
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          <div className="relative">
            {sessions.map(s => (
              <div key={`${cid}:${s.id}`} className={s.id === activeId ? "relative z-10" : "pointer-events-none invisible absolute inset-0 z-0"}>
                <PtyTerminal cid={cid} heightClass="h-[560px]" onCommandSubmit={recordCommand} onReady={send => (injectorsRef.current[s.id] = send)} />
              </div>
            ))}
          </div>
        </div>

        {historyOpen && (
          <Card className="h-fit">
            <CardHeader className="flex flex-row items-center justify-between border-b py-3">
              <CardTitle className="flex items-center gap-2 text-xs">
                <History className="size-3.5 text-primary" />
                Command history
              </CardTitle>
              {history.length > 0 && (
                <Button type="button" variant="ghost" size="icon-xs" aria-label="Clear command history" onClick={clearHistory}>
                  <Trash2 className="size-3.5" />
                </Button>
              )}
            </CardHeader>
            <CardContent className="max-h-135 overflow-y-auto p-2">
              {history.length === 0 ? (
                <p className="px-2 py-4 text-xs text-muted-foreground">Commands you run in this server&apos;s terminal will appear here for quick re-run.</p>
              ) : (
                <div className="grid gap-1">
                  {history.map((cmd, idx) => (
                    <button key={`${idx}:${cmd}`} type="button" onClick={() => runFromHistory(cmd)} title={`Run: ${cmd}`} className="truncate rounded-md px-2.5 py-1.5 text-left font-mono text-xs text-foreground transition-colors hover:bg-muted">
                      {cmd}
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </>
  )
}
