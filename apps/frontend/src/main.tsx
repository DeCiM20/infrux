import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { httpBatchLink } from "@trpc/client"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { HelmetProvider } from "react-helmet-async"
import superjson from "superjson"
import App from "./App"
import { api } from "./lib/trpc"
import "./index.css"

window.addEventListener("vite:preloadError", () => {
  if (!sessionStorage.getItem("chunk_reload")) {
    sessionStorage.setItem("chunk_reload", "1")
    window.location.reload()
  } else {
    sessionStorage.removeItem("chunk_reload")
  }
})

const qc = new QueryClient()

const tc = api.createClient({
  links: [
    httpBatchLink({
      url: `${import.meta.env.VITE_BACKEND_URL}/trpc`,
      transformer: superjson,
      fetch: (url, options) => fetch(url, { ...options, credentials: "include" }),
    }),
  ],
})

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HelmetProvider>
      <api.Provider client={tc} queryClient={qc}>
        <QueryClientProvider client={qc}>
          <App />
        </QueryClientProvider>
      </api.Provider>
    </HelmetProvider>
  </StrictMode>,
)
