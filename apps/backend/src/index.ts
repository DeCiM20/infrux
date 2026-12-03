import "./bootstrap.js"

import { createServer } from "node:http"
import { appRouter } from "@servix/trpc"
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

// Rate-limited tRPC Application APIs
const limiter = createRateLimiter({ windowSeconds: 60, maxRequests: 120, keyPrefix: "trpc" })

app.use("/trpc", limiter, createExpressMiddleware({ router: appRouter, createContext: opts => createContext(opts, AppServices) }))

// 404 handler
app.use((req: Request, res: ExpressResponse, _next: NextFunction) => res.status(404).json({ error: `Route ${req.originalUrl} not found` }))

app.use((err: { status?: number; message?: string }, _req: Request, res: ExpressResponse, _next: NextFunction) => {
  console.error("[server error]", err)
  res.status(err.status ?? 500).json({ error: err.message ?? "Internal server error" })
})

const server = createServer(app)
attachTerminalServer(server)

server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`))
