import { type ReactNode, useEffect, useState } from "react"
import { api } from "~/lib/trpc"
import { WorkspaceContext } from "./index"

const STORAGE_CID_KEY = "servix-active-cid"

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { data: instances = [], isLoading: isLoadingInstances, refetch: refetchInstances } = api.instance.list.useQuery(undefined, { retry: false })

  const [selectedCid, setSelectedCid] = useState<string | null>(() => localStorage.getItem(STORAGE_CID_KEY))

  const activeInstance = (instances.find(inst => inst.id === selectedCid) ?? instances[0])!
  const cid = activeInstance?.id ?? ""

  function setCid(nextCid: string) {
    setSelectedCid(nextCid)
    localStorage.setItem(STORAGE_CID_KEY, nextCid)
  }

  const [theme, setTheme] = useState(() => localStorage.getItem("servix-theme") || "dark")

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const apply = () => {
      const resolved = theme === "system" ? (media.matches ? "dark" : "light") : theme
      document.documentElement.classList.toggle("dark", resolved === "dark")
      document.documentElement.setAttribute("data-theme", resolved)
    }
    apply()
    localStorage.setItem("servix-theme", theme)
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [theme])

  return (
    <WorkspaceContext.Provider value={{ instances, loading: isLoadingInstances, refetchInstances, cid, setCid, active: activeInstance, theme, setTheme }}>
      {children}
    </WorkspaceContext.Provider>
  )
}
