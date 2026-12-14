"use client";

import { motion } from "motion/react";
import { Eye, MousePointerClick, FileText } from "lucide-react";
import { EXPO } from "@/components/corbel-dashboard";
import type { ActivityItem } from "@/lib/analytics";
import { humanizePath } from "@/lib/analytics-helpers";
import type { Dictionary } from "@/lib/i18n";

function timeAgo(date: Date, now: number): string {
  // Clamp at 0: a row timestamped slightly ahead of the client clock (server
  // vs browser skew) would otherwise render as "-28623s ago".
  const s = Math.max(0, Math.floor((now - date.getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const ICON = {
  page_view: FileText,
  product_view: Eye,
  product_click: MousePointerClick,
} as const;

export function ActivityFeed({ items, dict, now }: { items: ActivityItem[]; dict: Dictionary; now: number }) {
  const LABEL = {
    page_view: dict.overview.pageViewed,
    product_view: dict.overview.productViewed,
    product_click: dict.overview.productClicked,
  } as const;
  const pathLabels = {
    home: dict.overview.pathHome,
    category: dict.overview.pathCategory,
    product: dict.overview.pathProduct,
  };

  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">{dict.analytics.noActivity}</p>;
  }
  return (
    <ul className="space-y-1.5">
      {items.map((item, i) => {
        const Icon = ICON[item.kind];
        // Only page views carry a URL as their detail; the product kinds
        // already carry a product name.
        const detail =
          item.kind === "page_view" && item.detail
            ? humanizePath(item.detail, pathLabels)
            : item.detail;
        return (
          <motion.li
            key={item.id}
            className="-mx-2 flex items-start gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[var(--cb-well)]"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, ease: EXPO, delay: 0.1 + Math.min(i, 8) * 0.04 }}
          >
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Icon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{LABEL[item.kind]}</p>
              {detail && (
                <p className="truncate text-xs text-muted-foreground">
                  {detail}
                </p>
              )}
            </div>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {timeAgo(item.at, now)}
            </span>
          </motion.li>
        );
      })}
    </ul>
  );
}
