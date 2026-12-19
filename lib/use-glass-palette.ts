"use client";

import { useEffect, useMemo, useState } from "react";
import type { GlassOptics } from "@/components/liquid-glass/glass-layer";

export type TenantGlassPalette = {
  /** Hex accent for Switch/Checkbox active fills (not a CSS var). */
  accent: string;
  /** Hex surface tint for clear WebGL2 glass panes. */
  surface: string;
  /** Hex rim/border color for glass optics. */
  border: string;
  /** Four hex colours (back of wake -> front) for GlassActionButton sweep wave. */
  sweepColors: readonly [string, string, string, string];
  /** Whether the current dashboard theme is dark. */
  dark: boolean;
};

const PALETTES: Record<string, { light: Omit<TenantGlassPalette, "dark">; dark: Omit<TenantGlassPalette, "dark"> }> = {
  mono: {
    light: {
      accent: "#121212",
      surface: "#f6f6f3",
      border: "#121212",
      sweepColors: ["#181a1f", "#3f4652", "#8b95a5", "#e8edf3"],
    },
    dark: {
      accent: "#ededeb",
      surface: "#1c1c1a",
      border: "#ffffff",
      sweepColors: ["#23262d", "#5b6474", "#a9b3c4", "#f4f6f9"],
    },
  },
  kawada: {
    light: {
      accent: "#8952be",
      surface: "#f9f4fc",
      border: "#4e2a78",
      sweepColors: ["#4e2a78", "#8952be", "#db0082", "#f6c9e5"],
    },
    dark: {
      accent: "#d0a5f5",
      surface: "#2a1f36",
      border: "#d0a5f5",
      sweepColors: ["#5f3194", "#a664e0", "#f04aa8", "#fbd9ee"],
    },
  },
  komibright: {
    light: {
      accent: "#0e6fb8",
      surface: "#f0f5fd",
      border: "#010048",
      sweepColors: ["#010048", "#0e6fb8", "#58a9e6", "#d8ecfc"],
    },
    dark: {
      accent: "#8fc3ec",
      surface: "#131a38",
      border: "#8fc3ec",
      sweepColors: ["#0c1d5e", "#1e82cc", "#72beee", "#e1f2fe"],
    },
  },
  default: {
    light: {
      accent: "#2a6f9a",
      surface: "#f1f6f8",
      border: "#14202a",
      sweepColors: ["#163c54", "#2a6f9a", "#79b6e3", "#dcf0fc"],
    },
    dark: {
      accent: "#79b6e3",
      surface: "#17222a",
      border: "#ffffff",
      sweepColors: ["#1c4c6b", "#3a88ba", "#8ec6ee", "#e4f4fe"],
    },
  },
};

function readCurrentPalette(): TenantGlassPalette {
  if (typeof document === "undefined") {
    return { ...PALETTES.mono.light, dark: false };
  }
  const cb = document.querySelector<HTMLElement>(".cb[data-palette]");
  const name = cb?.dataset.palette ?? "mono";
  const dark =
    cb?.dataset.theme === "dark" ||
    document.documentElement.classList.contains("dark");
  const entry = PALETTES[name] ?? PALETTES.default;
  return { ...(dark ? entry.dark : entry.light), dark };
}

/**
 * Tracks the active STEEZ tenant palette (`mono`, `kawada`, `komibright`) and
 * light/dark theme so Liquid Glass components match the dashboard's colors.
 */
export function useTenantGlassPalette(): TenantGlassPalette {
  const [palette, setPalette] = useState<TenantGlassPalette>(() => ({
    ...PALETTES.mono.light,
    dark: false,
  }));

  useEffect(() => {
    const sync = () => {
      const next = readCurrentPalette();
      setPalette((prev) =>
        prev.accent === next.accent &&
        prev.surface === next.surface &&
        prev.border === next.border &&
        prev.dark === next.dark
          ? prev
          : next,
      );
    };
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    const cb = document.querySelector(".cb[data-palette]");
    if (cb) {
      observer.observe(cb, {
        attributes: true,
        attributeFilter: ["data-palette", "data-theme"],
      });
    }
    return () => observer.disconnect();
  }, []);

  return palette;
}

/**
 * Shared WebGL2 optics for clear Liquid Glass cards across the dashboard.
 * Enables real specular bevel, fresnel glow, edge dispersion, and live
 * cursor-tracking rim light while keeping each tenant's surface & rim tint.
 */
export function useGlassCardOptics(): GlassOptics {
  const palette = useTenantGlassPalette();
  return useMemo(
    () => ({
      tintColor: palette.surface,
      borderColor: palette.border,
      borderAlpha: palette.dark ? 0.34 : 0.16,
      frostEdge: 1.3,
      refraction: 1.3,
      saturation: 1.45,
      light: 0.72,
      cursorLight: true,
      rim: 0.95,
      bevel: 0.85,
      fresnel: 0.65,
      reflection: 0.7,
      dispersion: 0.14,
    }),
    [palette.surface, palette.border, palette.dark],
  );
}

/**
 * Shared WebGL2 optics for tinted Liquid Glass hero cards & dock surfaces so
 * they also catch interactive cursor-reactive specular rim light.
 */
export function useTintedGlassCardOptics(): GlassOptics {
  return useMemo(
    () => ({
      light: 0.85,
      cursorLight: true,
      rim: 1,
      bevel: 0.9,
      fresnel: 0.55,
      reflection: 0.75,
    }),
    [],
  );
}
