"use client";

import { useMemo } from "react";
import { GlassToaster } from "@/components/liquid-glass/glass-toast";
import { useTenantGlassPalette } from "@/lib/use-glass-palette";

export function DashboardToaster({
  regionLabel,
  showLess,
  clear,
}: {
  regionLabel: string;
  showLess: string;
  clear: string;
}) {
  const palette = useTenantGlassPalette();
  const optics = useMemo(
    () => ({
      tintColor: palette.surface,
      borderColor: palette.border,
      borderAlpha: palette.dark ? 0.24 : 0.1,
    }),
    [palette.surface, palette.border, palette.dark],
  );

  return (
    <GlassToaster
      side="top"
      align="end"
      title={regionLabel}
      aria-label={regionLabel}
      labels={{ less: showLess, clear }}
      optics={optics}
    />
  );
}
