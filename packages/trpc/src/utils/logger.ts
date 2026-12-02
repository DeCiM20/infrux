/** biome-ignore-all lint/suspicious/noExplicitAny: logs can be of type any */
import { env } from "../env.js"

const logger = {
  log: (...args: any[]) => env.NODE_ENV !== "production" && console.log(...args),
  error: (...args: any[]) => env.NODE_ENV !== "production" && console.error(...args),
  warn: (...args: any[]) => env.NODE_ENV !== "production" && console.warn(...args),
  info: (...args: any[]) => env.NODE_ENV !== "production" && console.info(...args),
}

export default logger
