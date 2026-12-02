const { spawn } = require("node:child_process")

const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]
let i = 0

process.stdout.write("Cleaning workspace ")

const spinner = setInterval(() => process.stdout.write(`\rCleaning workspace ${frames[i++ % frames.length]}`), 80)

const isWin = process.platform === "win32"

const command = isWin ? ["cmd.exe", ["/c", "pnpm dlx rimraf --glob **/node_modules **/dist **/.turbo **/*.tsbuildinfo"]] : ["pnpm", ["dlx", "rimraf", "--glob", "**/node_modules", "**/dist", "**/.turbo", "**/*.tsbuildinfo"]]

const child = spawn(command[0], command[1], { stdio: "ignore", windowsHide: true })

child.on("close", code => {
  clearInterval(spinner)
  process.stdout.write(code === 0 ? "\rCleaning workspace ✔️\n" : "\rCleaning workspace ❌\n")
  process.exit(code ?? 1)
})

child.on("error", err => {
  clearInterval(spinner)
  console.error("\nSpawn failed:", err)
  process.exit(1)
})
