import type { Server } from "node:http"
import { ssh } from "@infrux/trpc"
import { type WebSocket, WebSocketServer } from "ws"

type SshStream = Awaited<ReturnType<typeof ssh.openShell>>
type ClientMessage = { type: "input"; data: string } | { type: "resize"; cols: number; rows: number }

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(payload))
}

export function attachTerminalServer(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true })

  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`)
    if (url.pathname !== "/ws/terminal") {
      socket.destroy()
      return
    }

    wss.handleUpgrade(req, socket, head, ws => wss.emit("connection", ws, req))
  })

  wss.on("connection", async (ws, req) => {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`)
    const cid = url.searchParams.get("cid")?.trim() ?? ""
    const containerId = url.searchParams.get("containerId")?.trim() || undefined
    const cols = Math.max(20, Math.min(400, Number(url.searchParams.get("cols")) || 80))
    const rows = Math.max(5, Math.min(200, Number(url.searchParams.get("rows")) || 24))

    if (!cid) {
      sendJson(ws, { type: "error", message: "Missing connection ID (cid)" })
      ws.close()
      return
    }

    let stream: SshStream | null = null

    try {
      stream = containerId ? await ssh.openContainerShell(cid, containerId, { cols, rows }) : await ssh.openShell(cid, { cols, rows })

      console.info(`[terminal] ws ready cid=${cid}${containerId ? ` container=${containerId}` : ""}`)
      sendJson(ws, { type: "ready" })

      stream.on("data", (chunk: Buffer) => sendJson(ws, { type: "output", data: chunk.toString("utf8") }))

      stream.stderr.on("data", (chunk: Buffer) => sendJson(ws, { type: "output", data: chunk.toString("utf8") }))

      stream.on("close", () => {
        sendJson(ws, { type: "exit" })
        if (ws.readyState === ws.OPEN) ws.close()
      })

      ws.on("message", raw => {
        if (!stream) return
        try {
          const msg = JSON.parse(raw.toString()) as ClientMessage
          if (msg.type === "input" && typeof msg.data === "string") stream.write(msg.data)
          else if (msg.type === "resize" && Number.isFinite(msg.cols) && Number.isFinite(msg.rows)) stream.setWindow(Math.max(5, Math.round(msg.rows)), Math.max(20, Math.round(msg.cols)), 0, 0)
        } catch {
          // Ignore malformed control frames
        }
      })

      ws.on("close", () => {
        console.info(`[terminal] ws closed cid=${cid}${containerId ? ` container=${containerId}` : ""}`)
        if (stream) {
          stream.close()
          stream = null
        }
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to open terminal session"
      console.error(`[terminal] ws error cid=${cid}: ${message}`)
      sendJson(ws, { type: "error", message })
      ws.close()
    }
  })

  return wss
}
