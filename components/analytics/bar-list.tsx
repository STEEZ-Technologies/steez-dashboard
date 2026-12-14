"use client";

import { motion } from "motion/react";
import { EXPO } from "@/components/corbel-dashboard";

export function BarList({
  items,
  emptyLabel = "No data yet.",
}: {
  /** `node` replaces the plain label text, e.g. a country with its flag. */
  /** `value` replaces the printed count, e.g. "42%"; the bar still uses `count`. */
  items: { label: string; count: number; node?: React.ReactNode; value?: string }[];
  emptyLabel?: string;
}) {
  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  }
  const max = Math.max(...items.map((i) => i.count), 1);
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <motion.li
          key={item.label}
          className="group relative overflow-hidden rounded-lg transition-colors hover:bg-[var(--cb-well)]"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EXPO, delay: 0.08 + Math.min(i, 8) * 0.04 }}
        >
          <div className="relative z-10 flex items-center justify-between gap-3 px-2.5 py-1.5">
            <span className="truncate text-sm font-medium">{item.node ?? item.label}</span>
            <span className="text-sm font-medium tabular-nums text-muted-foreground">
              {item.value ?? item.count.toLocaleString()}
            </span>
          </div>
          <motion.div
            className="pointer-events-none absolute inset-y-0 left-0 w-full origin-left rounded-lg bg-[color-mix(in_oklch,var(--chart-2),transparent_84%)]"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: Math.max(0.02, item.count / max) }}
            transition={{ duration: 0.8, ease: EXPO, delay: 0.14 + Math.min(i, 8) * 0.045 }}
          />
        </motion.li>
      ))}
    </ul>
  );
}
