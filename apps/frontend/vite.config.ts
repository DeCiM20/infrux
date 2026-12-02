import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type PluginOption } from "vite"

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const useHttps = mode === "https"
  const plugins: PluginOption[] = [react(), tailwindcss()]

  return {
    server: {
      ...(useHttps ? { https: {} } : {}),
      host: true,
      proxy: {
        "/trpc": { target: "http://localhost:3001", changeOrigin: true, secure: false },
        "/api": { target: "http://localhost:3001", changeOrigin: true, secure: false },
      },
    },
    preview: {
      allowedHosts: true,
    },
    plugins,
    resolve: {
      alias: {
        "~": path.resolve(__dirname, "./src"),
      },
    },
  }
})
