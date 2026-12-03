import cors from "cors"
import { env } from "./env.js"

const origins = env.CLIENT_URL.split(",").map(o => o.trim()).filter(Boolean)

export default cors({ origin: origins, credentials: true })
