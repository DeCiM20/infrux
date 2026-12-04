import "./bootstrap.js"

import fs from "node:fs"
import { createServer } from "node:http"
import path from "node:path"
import { appRouter } from "@infrux/trpc"
import { createExpressMiddleware } from "@trpc/server/adapters/express"
import bodyParser from "body-parser"
import express, { type Response as ExpressResponse, type NextFunction, type Request } from "express"
import cors from "./cors.js"
import { env } from "./env.js"
import { createRateLimiter } from "./middleware/rateLimit.js"
import { AppServices } from "./services.js"
import { attachTerminalServer } from "./terminal.js"
import { createContext } from "./trpc/context.js"

const app = express()
const PORT = env.PORT

// Parsing & Core Middlewares
app.use(bodyParser.urlencoded({ extended: true }))
app.use(express.json({ limit: "15mb" }))
app.use(cors)

app.get("/health", (_req: Request, res: ExpressResponse) => res.status(200).json({ ok: true }))

// Rate-limited tRPC Application APIs
const limiter = createRateLimiter({ windowSeconds: 60, maxRequests: 120, keyPrefix: "trpc" })

app.use("/trpc", limiter, createExpressMiddleware({ router: appRouter, createContext: opts => createContext(opts, AppServices) }))

const staticDir = process.env.STATIC_DIR ? path.resolve(process.env.STATIC_DIR) : path.resolve(import.meta.dirname, "../public")
if (fs.existsSync(path.join(staticDir, "index.html"))) {
  app.use("/assets", express.static(path.join(staticDir, "assets"), { maxAge: "1y", immutable: true }))
  app.use(express.static(staticDir))
  app.use((req: Request, res: ExpressResponse, next: NextFunction) => {
    if (req.method !== "GET" || req.path.startsWith("/trpc") || req.path.startsWith("/ws/")) return next()
    res.sendFile(path.join(staticDir, "index.html"))
  })
}

// 404 handler
app.use((req: Request, res: ExpressResponse, _next: NextFunction) => res.status(404).json({ error: `Route ${req.originalUrl} not found` }))

app.use((err: { status?: number; message?: string }, _req: Request, res: ExpressResponse, _next: NextFunction) => {
  console.error("[server error]", err)
  res.status(err.status ?? 500).json({ error: err.message ?? "Internal server error" })
})

const server = createServer(app)
attachTerminalServer(server)

server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`))
