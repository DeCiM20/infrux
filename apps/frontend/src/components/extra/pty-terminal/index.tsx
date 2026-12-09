import { FitAddon } from "@xterm/addon-fit"
import { Terminal } from "@xterm/xterm"
import "@xterm/xterm/css/xterm.css"
import { RotateCw } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Button } from "~/components/ui/button"

type ConnectionState = "connecting" | "connected" | "closed" | "error"

function getWsUrl(cid: string, cols: number, rows: number, containerId?: string): string {
  const httpBase = import.meta.env.VITE_BACKEND_URL || window.location.origin
  const wsBase = httpBase.replace(/^http/i, "ws").replace(/\/+$/, "")
  const params = new URLSearchParams({ cid, cols: String(cols), rows: String(rows) })
  if (containerId) params.set("containerId", containerId)
  return `${wsBase}/ws/terminal?${params.toString()}`
}

type PtyTerminalProps = { cid: string; containerId?: string; heightClass?: string; onCommandSubmit?: (command: string) => void; onReady?: (sendInput: (text: string) => void) => void }

export function PtyTerminal(props: PtyTerminalProps) {
  const [sessionSeed, setSessionSeed] = useState(0)
  return <PtyTerminalSession key={sessionSeed} {...props} onReconnect={() => setSessionSeed(s => s + 1)} />
}

function PtyTerminalSession({ cid, containerId, heightClass = "h-[520px]", onCommandSubmit, onReady, onReconnect }: PtyTerminalProps & { onReconnect: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const onCommandRef = useRef(onCommandSubmit)
  onCommandRef.current = onCommandSubmit
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady

  const [state, setState] = useState<ConnectionState>("connecting")
  const [errorMsg, setErrorMsg] = useState("")

  useEffect(() => {
    const container = hostRef.current
    if (!container || !cid) return

    setState("connecting")
    setErrorMsg("")

    const term = new Terminal({ cursorBlink: true, fontFamily: '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace', fontSize: 13, lineHeight: 1.35, theme: { background: "#09090b", foreground: "#e4e4e7", cursor: "#a3e635", selectionBackground: "#27272a" } })
    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(container)
    fitAddon.fit()

    term.attachCustomKeyEventHandler(event => {
      if (event.type !== "keydown") return true

      const isMod = event.ctrlKey || event.metaKey
      if (!isMod) return true

      const key = event.key.toLowerCase()
      if (key === "c" && (term.hasSelection() || event.shiftKey)) {
        const selection = term.getSelection()
        if (selection) void navigator.clipboard?.writeText(selection)
        return false
      }

      if (key === "v") return false

      return true
    })

    term.attachCustomKeyEventHandler(event => {
      if (event.type !== "keydown") return true

      const isMod = event.ctrlKey || event.metaKey
      if (!isMod) return true

      const key = event.key.toLowerCase()
      if (key === "c" && (term.hasSelection() || event.shiftKey)) {
        const selection = term.getSelection()
        if (selection) void navigator.clipboard?.writeText(selection)
        return false
      }

      if (key === "v") return false

      return true
    })

    const ws = new WebSocket(getWsUrl(cid, term.cols, term.rows, containerId))
    wsRef.current = ws

    onReadyRef.current?.((text: string) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "input", data: text }))
        term.focus()
      }
    })

    let lineBuffer = ""

    ws.onmessage = event => {
      try {
        const msg = JSON.parse(String(event.data)) as { type: string; data?: string; message?: string }
        if (msg.type === "ready") {
          setState("connected")
          fitAddon.fit()
          ws.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }))
          term.focus()
        } else if (msg.type === "output" && msg.data) {
          term.write(msg.data)
        } else if (msg.type === "error") {
          setState("error")
          setErrorMsg(msg.message ?? "Terminal connection error")
          term.writeln(`\r\n\x1b[31m[error] ${msg.message ?? "Connection failed"}\x1b[0m`)
        } else if (msg.type === "exit") {
          setState("closed")
          term.writeln("\r\n\x1b[90m[session closed]\x1b[0m")
        }
      } catch {
        // Ignore malformed frames
      }
    }

    ws.onerror = () => {
      setState("error")
      setErrorMsg("WebSocket connection error")
    }

    ws.onclose = () => {
      setState(prev => (prev === "error" ? prev : "closed"))
    }

    const dataSub = term.onData(data => {
      if (ws.readyState !== WebSocket.OPEN) return
      ws.send(JSON.stringify({ type: "input", data }))

      if (data === "\r") {
        const cmd = lineBuffer.trim()
        lineBuffer = ""
        if (cmd) onCommandRef.current?.(cmd)
      } else if (data === "\x7f") lineBuffer = lineBuffer.slice(0, -1)
      else if (data === "\x03" || data === "\x15") lineBuffer = ""
      else if (data.length === 1 && data >= " ") lineBuffer += data
    })

    const resizeObserver = new ResizeObserver(() => {
      if (container.clientWidth === 0 || container.clientHeight === 0) return
      fitAddon.fit()
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }))
    })
    resizeObserver.observe(container)

    return () => {
      resizeObserver.disconnect()
      dataSub.dispose()
      wsRef.current = null
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) ws.close()
      term.dispose()
    }
  }, [cid, containerId])

  return (
    <div className="flex flex-col overflow-hidden rounded-lg border bg-zinc-950">
      <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-xs">
        <div className="flex items-center gap-2">
          <span className={`size-2 rounded-full ${state === "connected" ? "bg-emerald-400" : state === "connecting" ? "animate-pulse bg-amber-400" : "bg-red-400"}`} />
          <span className="font-mono text-[11px] text-zinc-300">{state === "connected" ? (containerId ? `docker exec: ${containerId}` : "SSH session active") : state === "connecting" ? "Connecting..." : errorMsg || "Session closed"}</span>
        </div>

        {(state === "closed" || state === "error") && (
          <Button type="button" size="xs" variant="secondary" onClick={onReconnect}>
            <RotateCw className="size-3" />
            Reconnect
          </Button>
        )}
      </div>

      <div ref={hostRef} className={`w-full p-2 ${heightClass}`} />
    </div>
  )
}
