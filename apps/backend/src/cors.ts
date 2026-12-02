import cors from "cors"
import { env } from "./env.js"

const origins = (env as { CORS_ORIGIN?: string }).CORS_ORIGIN?.split(",").map((o) => o.trim()).filter(Boolean) ?? ["http://localhost:5173"]

export default cors({ origin: origins, credentials: true })
