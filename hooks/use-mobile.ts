import * as React from "react"

const MOBILE_BREAKPOINT = 768
const SHELL_MOBILE_BREAKPOINT = 1024
const QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`
const SHELL_QUERY = `(max-width: ${SHELL_MOBILE_BREAKPOINT - 1}px)`

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY)
  mql.addEventListener("change", onChange)
  return () => mql.removeEventListener("change", onChange)
}

function subscribeShell(onChange: () => void) {
  const mql = window.matchMedia(SHELL_QUERY)
  mql.addEventListener("change", onChange)
  return () => mql.removeEventListener("change", onChange)
}

// Read straight from the browser instead of mirroring it into state, so there
// is no post-mount setState and no extra render on load.
export function useIsMobile() {
  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  )
}

/** Matches CorbelWorkspace's lg (1024px) mobile/desktop shell breakpoint. */
export function useIsMobileShell() {
  return React.useSyncExternalStore(
    subscribeShell,
    () => window.matchMedia(SHELL_QUERY).matches,
    () => false,
  )
}
