import { useEffect, useState } from "react"

export function useFirstLoadAnimation(key: string): boolean {
  const [shouldAnimate, setShouldAnimate] = useState<boolean>(false)

  useEffect(() => {
    // useEffect runs only on client, but this keeps TS & lint happy
    if (typeof window === "undefined") return

    const hasAnimated = window.sessionStorage.getItem(key)

    if (!hasAnimated) {
      setShouldAnimate(true)
      window.sessionStorage.setItem(key, "true")
    }
  }, [key])

  return shouldAnimate
}
