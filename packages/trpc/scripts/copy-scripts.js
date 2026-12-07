import fs from "node:fs"
import path from "node:path"

// Copy router shell scripts into dist/routers/<router>/scripts
const routersDir = "src/routers"
for (const entry of fs.readdirSync(routersDir)) {
  const srcScripts = path.join(routersDir, entry, "scripts")
  if (fs.existsSync(srcScripts)) fs.cpSync(srcScripts, path.join("dist/routers", entry, "scripts"), { recursive: true })
}

// Copy shared service shell scripts into dist/services/scripts
const serviceScripts = "src/services/scripts"
if (fs.existsSync(serviceScripts)) fs.cpSync(serviceScripts, "dist/services/scripts", { recursive: true })
