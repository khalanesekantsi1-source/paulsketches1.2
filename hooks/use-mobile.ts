import { useSyncExternalStore } from "react"

const PHONE = "(max-width: 767px)"

function watch(onChange: () => void) {
  const query = window.matchMedia(PHONE)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

export function useIsMobile() {
  return useSyncExternalStore(watch, () => window.matchMedia(PHONE).matches, () => false)
}
