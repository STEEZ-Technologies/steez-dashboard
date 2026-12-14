"use client";

import { motion } from "motion/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarList } from "@/components/analytics/bar-list";
import { CALM, CorbelCount, EXPO } from "@/components/corbel-dashboard";
import { useT } from "@/lib/i18n/provider";
import type { getWeeklyDigest } from "@/lib/analytics";

type Digest = Awaited<ReturnType<typeof getWeeklyDigest>>;

function DeltaBadge({ delta, prominent = false }: { delta: number | null; prominent?: boolean }) {
  if (delta === null) return null;
  const up = delta >= 0;
  return (
    <span
      className={
        (prominent
          ? "inline-flex rounded-full px-2.5 py-1 text-sm font-semibold " + (up ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]" : "bg-[var(--cb-down-soft)] text-[var(--cb-down)]")
          : "ml-1.5 text-xs font-semibold " + (up ? "text-[var(--chart-2)]" : "text-destructive"))
      }
    >
      {up ? "+" : ""}
      {delta}%
    </span>
  );
}

export function WeeklyDigest({ digest, featured = false, days = 7 }: { digest: Digest; featured?: boolean; days?: 7 | 30 | 90 }) {
  const { dict } = useT();
  const title = days === 7 ? dict.digest.title : days === 30 ? (dict.digest.monthlyTitle) : dict.digest.quarterTitle;
  const subtitle = days === 7 ? dict.digest.subtitle : days === 30 ? dict.digest.monthlySubtitle : dict.digest.quarterSubtitle;
  const { kpis, topByClicks, topByViews, referrers } = digest;
  const hasAny = kpis.pageViews.value > 0 || kpis.productViews.value > 0;
  const metrics = [
    { label: dict.overview.pageViews, raw: kpis.pageViews.value, isPct: false, delta: kpis.pageViews.delta },
    { label: dict.overview.productViews, raw: kpis.productViews.value, isPct: false, delta: kpis.productViews.delta },
    { label: dict.overview.productClicks, raw: kpis.productClicks.value, isPct: false, delta: kpis.productClicks.delta },
    { label: dict.analytics.clickThrough, raw: kpis.ctr.value, isPct: true, delta: kpis.ctr.delta },
  ];

  return (
    <Card className={featured ? "border border-white/55 bg-[var(--cb-glass)] backdrop-blur-[16px]" : undefined}>
      <CardHeader>
        <CardTitle className={featured ? "text-2xl font-semibold tracking-tight" : undefined}>{title}</CardTitle>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </CardHeader>
      <CardContent>
        {!hasAny ? (
          <p className="text-sm text-muted-foreground">{days === 7 ? dict.digest.noData : dict.digest.noDataPeriod}</p>
        ) : (
          <div className={featured ? "space-y-8" : "grid gap-4 sm:grid-cols-2"}>
            <div className={featured ? "grid grid-cols-2 gap-3 xl:grid-cols-4" : "space-y-3"}>
              {metrics.map((metric, idx) => featured ? (
                <motion.div
                  key={metric.label}
                  className="min-w-0 rounded-2xl border border-white/60 bg-white/45 p-4 shadow-sm backdrop-blur-md transition-colors hover:bg-white/65 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10 sm:p-5"
                  initial={{ opacity: 0, y: 14, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.6, ease: EXPO, delay: 0.24 + idx * 0.065 }}
                  whileHover={{ y: -2, transition: { duration: 0.3, ease: CALM } }}
                >
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground">{metric.label}</p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-foreground sm:text-4xl">
                    <CorbelCount
                      value={metric.raw}
                      format={metric.isPct ? (n) => `${n.toFixed(1)}%` : (n) => Math.round(n).toLocaleString("en-US")}
                      duration={1.1}
                      delay={0.28 + idx * 0.06}
                    />
                  </p>
                  <div className="mt-3"><DeltaBadge delta={metric.delta} prominent /></div>
                </motion.div>
              ) : (
                <div key={metric.label} className="flex items-baseline justify-between">
                  <span className="text-sm text-muted-foreground">{metric.label}</span>
                  <span className="tabular-nums">{metric.isPct ? `${metric.raw}%` : metric.raw.toLocaleString()}<DeltaBadge delta={metric.delta} /></span>
                </div>
              ))}
            </div>

            <div className={featured ? "grid gap-6 border-t border-border/70 pt-6 lg:grid-cols-3" : "space-y-4"}>
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {dict.digest.topClicked}
                </p>
                <BarList
                  items={topByClicks.map((p) => ({ label: p.name, count: p.clicks }))}
                />
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {dict.digest.topViewed}
                </p>
                <BarList
                  items={topByViews.map((p) => ({ label: p.name, count: p.views }))}
                />
              </div>
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {dict.digest.topReferrers}
                </p>
                <BarList
                  items={referrers.map((r) => ({ label: r.source ?? dict.enquiryAnalytics.unknownSource, count: r.count }))}
                />
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
