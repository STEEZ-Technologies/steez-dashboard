"use client";

import { useEffect } from "react";

/** Jumps to the #topic in the address once the manual has rendered — the
    page streams in after the browser's own jump, so that one finds nothing. */
export function ScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    if (target instanceof HTMLDetailsElement) target.open = true;
    requestAnimationFrame(() => {
      target.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start",
      });
    });
  }, []);
  return null;
}
