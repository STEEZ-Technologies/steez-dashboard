"use client";

import { Children, type ReactNode, useMemo, useState } from "react";
import { AreaChart } from "@/components/charts/area-chart";
import { Area } from "@/components/charts/area";
import { Grid } from "@/components/charts/grid";
import { XAxis } from "@/components/charts/x-axis";
import { YAxis } from "@/components/charts/y-axis";
import { ChartTooltip } from "@/components/charts/tooltip";
import { ShareDonut } from "@/components/analytics/share-donut";
import { useT } from "@/lib/i18n/provider";
import type { GoogleReport, ReportDays } from "@/lib/google-report-types";

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });
const format = (value: number) => number.format(value);

function ReportCards({ children }: { children: ReactNode }) {
  return <div className="columns-1 gap-4 lg:columns-2">
    {Children.map(children, (child) => <div className="mb-4 break-inside-avoid">
      {child}
    </div>)}
  </div>;
}

function Metrics({ items }: { items: Array<{ label: string; value: string }> }) {
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
    {items.map(({ label, value }) => <div key={label} className="rounded-2xl bg-[var(--cb-glass-2)] p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</p>
    </div>)}
  </div>;
}

function Ranking({ title, items, unit, emptyLabel }: {
  title: string;
  items: Array<{ label: string; count: number; detail?: string }>;
  unit: string;
  emptyLabel: string;
}) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return <section className="cb-pane min-w-0 rounded-[24px] p-5 sm:p-6">
    <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
    <p className="mt-0.5 text-xs text-muted-foreground">{unit}</p>
    {items.length ? <ul className="mt-4 space-y-3">
      {items.map((item) => <li key={item.label} className="min-w-0">
        <div className="flex items-start justify-between gap-3 text-sm">
          <span className="min-w-0 break-words font-medium">{item.label}</span>
          <span className="shrink-0 text-right tabular-nums text-muted-foreground">{format(item.count)}</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--cb-glass-2)]">
          <div className="h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${Math.max(0, item.count / max * 100)}%` }} />
        </div>
        {item.detail && <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>}
      </li>)}
    </ul> : <p className="mt-4 text-sm text-muted-foreground">{emptyLabel}</p>}
  </section>;
}

function Distribution({ title, unit, items, emptyLabel, otherLabel }: {
  title: string;
  unit: string;
  items: Array<{ label: string; count: number }>;
  emptyLabel: string;
  otherLabel: string;
}) {
  const slices = items.filter((item) => item.count > 0);
  const visible = slices.slice(0, 5);
  if (slices.length > 5) {
    const count = slices.slice(5).reduce((sum, item) => sum + item.count, 0);
    const other = visible.find((item) => item.label === "Other" || item.label === otherLabel);
    if (other) visible[visible.indexOf(other)] = { label: otherLabel, count: other.count + count };
    else visible.push({ label: otherLabel, count });
  }
  return <section className="cb-pane min-w-0 rounded-[24px] p-5 sm:p-6">
    <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
    <p className="mt-0.5 text-xs text-muted-foreground">{unit}</p>
    <div className="mt-4">
      <ShareDonut items={visible.map((item) => ({ label: item.label, value: item.count }))} centerLabel={unit} emptyLabel={emptyLabel} />
    </div>
  </section>;
}

function HorizontalBars({ title, unit, items, emptyLabel }: {
  title: string;
  unit: string;
  items: Array<{ label: string; count: number }>;
  emptyLabel: string;
}) {
  const rows = items.slice(0, 8);
  const max = Math.max(1, ...rows.map((item) => item.count));
  return <section className="cb-pane min-w-0 rounded-[24px] p-5 sm:p-6">
    <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
    <p className="mt-0.5 text-xs text-muted-foreground">{unit}</p>
    {rows.length ? <div className="mt-5">
      <div className="space-y-3">
        {rows.map((item) => <div key={item.label}>
          <div className="mb-1 flex items-start justify-between gap-3 text-xs">
            <span className="min-w-0 break-words font-medium">{item.label}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{format(item.count)}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-[var(--cb-glass-2)]">
            <div className="h-full rounded-full bg-[var(--chart-2)]" style={{ width: `${Math.max(0, item.count / max * 100)}%` }} />
          </div>
        </div>)}
      </div>
      <div className="mt-3 flex justify-between text-[11px] tabular-nums text-muted-foreground">
        <span>0</span><span>{format(max)}</span>
      </div>
    </div> : <p className="mt-4 text-sm text-muted-foreground">{emptyLabel}</p>}
  </section>;
}

function SearchOpportunity({ items }: { items: Array<{ query: string; clicks: number; impressions: number }> }) {
  const { dict } = useT();
  const g = dict.google;
  const [selected, setSelected] = useState(0);
  const points = items.filter((item) => item.impressions > 0);
  const maxX = Math.max(1, ...points.map((item) => item.impressions));
  const maxY = Math.min(1, Math.max(0.1, Math.ceil(Math.max(0, ...points.map((item) => item.clicks / item.impressions)) * 10) / 10));
  const activeIndex = Math.min(selected, points.length - 1);
  const current = points[activeIndex];
  return <section className="cb-pane min-w-0 rounded-[24px] p-5 sm:p-6">
    <h3 className="text-lg font-semibold tracking-tight">{g.searchOpportunityTitle}</h3>
    <p className="mt-0.5 text-xs text-muted-foreground">{g.searchOpportunitySub}</p>
    {current ? <>
      <div className="relative mb-8 ml-12 mr-3 mt-7 h-48 border-b border-l border-[var(--cb-line-2)]">
        {[0, 0.25, 0.5, 0.75, 1].map((fraction) => <div key={fraction}
          className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-[var(--cb-line)]"
          style={{ bottom: `${fraction * 100}%` }}>
          <span className="absolute right-full top-0 mr-2 -translate-y-1/2 text-[10px] tabular-nums text-muted-foreground">{percent.format(fraction * maxY)}</span>
        </div>)}
        {points.map((item, index) => <button key={item.query} type="button"
          aria-label={g.opportunityPointAria
            .replace("{query}", item.query)
            .replace("{impressions}", format(item.impressions))
            .replace("{ctr}", percent.format(item.clicks / item.impressions))}
          aria-pressed={index === activeIndex}
          onClick={() => setSelected(index)}
          className="absolute grid size-6 -translate-x-1/2 translate-y-1/2 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          style={{ left: `${item.impressions / maxX * 100}%`, bottom: `${item.clicks / item.impressions / maxY * 100}%` }}>
          <span className={`rounded-full border-2 border-background bg-[var(--chart-1)] ${index === activeIndex ? "size-4" : "size-3"}`} />
        </button>)}
        <span className="absolute left-0 top-full mt-1 text-[10px] text-muted-foreground">0</span>
        <span className="absolute right-0 top-full mt-1 text-[10px] tabular-nums text-muted-foreground">{g.impressionsCount.replace("{n}", format(maxX))}</span>
      </div>
      <div className="rounded-xl bg-[var(--cb-glass-2)] p-3">
        <p className="break-words text-sm font-semibold">{current.query}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {g.clicksAndCtr
            .replace("{clicks}", format(current.clicks))
            .replace("{ctr}", percent.format(current.clicks / current.impressions))}
        </p>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{g.selectPointHint}</p>
    </> : <p className="mt-4 text-sm text-muted-foreground">{g.noQueryImpressions}</p>}
  </section>;
}

function Trend({ title, points, measures }: {
  title: string;
  points: Array<{ date: string; [key: string]: string | number }>;
  measures: Array<{ key: string; label: string }>;
}) {
  const { dict } = useT();
  const g = dict.google;
  const [selected, setSelected] = useState(measures[0].key);
  const data = useMemo(() => points.map((point) => ({ date: new Date(`${point.date}T00:00:00Z`), value: Number(point[selected] ?? 0) })), [points, selected]);
  const label = measures.find((measure) => measure.key === selected)?.label ?? "";
  return <section className="cb-pane min-w-0 rounded-[24px] p-5 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      <div className="flex flex-wrap gap-1" aria-label={title}>
        {measures.map((measure) => <button key={measure.key} type="button" aria-pressed={selected === measure.key}
          onClick={() => setSelected(measure.key)}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold ${selected === measure.key ? "bg-primary text-primary-foreground" : "bg-[var(--cb-glass-2)] text-muted-foreground"}`}>
          {measure.label}
        </button>)}
      </div>
    </div>
    {data.length > 1 ? <div className="mt-3 min-w-0" role="img" aria-label={g.trendAria.replace("{title}", title).replace("{label}", label)}>
      <AreaChart data={data} style={{ height: 240, aspectRatio: "auto" }} animationDuration={0} yDomainTween={false}>
        <Grid horizontal />
        <Area dataKey="value" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.2} strokeWidth={2} />
        <XAxis />
        <YAxis />
        <ChartTooltip rows={(point) => [{ color: "var(--chart-1)", label, value: Number(point.value ?? 0) }]} />
      </AreaChart>
    </div> : <p className="py-8 text-sm text-muted-foreground">{g.notEnoughDailyData}</p>}
  </section>;
}

export function GoogleReportDashboard({ report, days, onDaysChange, loading, error, onRetry }: {
  report: GoogleReport | null;
  days: ReportDays;
  onDaysChange: (days: ReportDays) => void;
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  const { dict } = useT();
  const g = dict.google;
  const trafficMeasures = useMemo(
    () => [
      { key: "sessions", label: g.sessions },
      { key: "activeUsers", label: g.users },
      { key: "pageViews", label: g.pageViews },
    ],
    [g.sessions, g.users, g.pageViews],
  );
  const searchMeasures = useMemo(
    () => [
      { key: "clicks", label: g.clicks },
      { key: "impressions", label: g.impressions },
    ],
    [g.clicks, g.impressions],
  );
  const ga = report?.ga4;
  const search = report?.searchConsole;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{g.reportHeading}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{g.reportSubtitle}</p>
      </div>
      <div className="flex gap-1 rounded-full bg-[var(--cb-glass-2)] p-1" aria-label={g.reportPeriodAria}>
        {([7, 14, 30, 90] as const).map((value) => <button key={value} type="button" aria-pressed={days === value}
          onClick={() => onDaysChange(value)}
          className={`rounded-full px-3 py-2 text-sm font-semibold ${days === value ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
          {g.daysLabel.replace("{n}", String(value))}
        </button>)}
      </div>
    </div>
    {error && <div role="alert" className="cb-pane rounded-2xl p-4 text-sm text-[var(--cb-down)]">
      {error} <button type="button" className="ml-2 font-semibold underline" onClick={onRetry}>{g.retry}</button>
    </div>}
    {loading && !report && <p role="status" className="text-sm text-muted-foreground">{g.loadingReports}</p>}
    {report && report.warnings.length > 0 && <p role="status" className="rounded-2xl bg-[var(--cb-warn-soft)] p-4 text-sm text-[var(--cb-warn)]">
      {g.partialLoadWarning.replace("{warnings}", report.warnings.join(", "))} <button type="button" className="font-semibold underline" onClick={onRetry}>{g.retry}</button>
    </p>}
    {ga && <div className="space-y-4">
      <section className="cb-pane rounded-[24px] p-5 sm:p-6">
        <h3 className="mb-4 text-lg font-semibold tracking-tight">{g.ga4SectionTitle}</h3>
        {ga.totals ? <Metrics items={[
          { label: g.activeUsers, value: format(ga.totals.activeUsers) },
          { label: g.sessions, value: format(ga.totals.sessions) },
          { label: g.pageViews, value: format(ga.totals.pageViews) },
          { label: g.engagementRate, value: percent.format(ga.totals.engagementRate) },
          { label: g.newUsers, value: format(ga.totals.newUsers) },
          { label: g.keyEvents, value: format(ga.totals.keyEvents) },
        ]} /> : <p className="text-sm text-muted-foreground">{g.trafficTotalsUnavailable}</p>}
      </section>
      <Trend title={g.trafficOverTime} points={ga.trend} measures={trafficMeasures} />
      <ReportCards>
        <HorizontalBars title={g.topProductPages} unit={g.pageViews} items={ga.productPages} emptyLabel={g.noDataPeriod} />
        <Distribution title={g.trafficChannels} unit={g.sessions} items={ga.channels} emptyLabel={g.noDataPeriod} otherLabel={g.other} />
        <Ranking title={g.trafficSources} unit={g.sessionsBySourceMedium} items={ga.sources.map((p) => ({ label: p.label, count: p.count }))} emptyLabel={g.noDataPeriod} />
        <Ranking title={g.campaigns} unit={g.sessions} items={ga.campaigns.map((p) => ({ label: p.label, count: p.count }))} emptyLabel={g.noDataPeriod} />
        <Ranking title={g.topLandingPages} unit={g.sessions} items={ga.landingPages.map((p) => ({ label: p.path, count: p.count, detail: g.keyEventsDetail.replace("{n}", format(p.keyEvents)) }))} emptyLabel={g.noDataPeriod} />
        <Ranking title={g.visitorCountries} unit={g.activeUsers} items={ga.countries.map((p) => ({ label: p.label, count: p.count }))} emptyLabel={g.noDataPeriod} />
        <Distribution title={g.devices} unit={g.activeUsers} items={ga.devices} emptyLabel={g.noDataPeriod} otherLabel={g.other} />
        <Ranking title={g.keyEvents} unit={g.keyEventCount} items={ga.keyEvents.map((p) => ({ label: p.name, count: p.keyEvents }))} emptyLabel={g.noDataPeriod} />
        <Ranking title={g.leadAndFormEvents} unit={g.trackedEventCounts} items={ga.leadEvents.map((p) => ({ label: p.name, count: p.events, detail: g.markedAsKeyEvents.replace("{n}", format(p.keyEvents)) }))} emptyLabel={g.noDataPeriod} />
      </ReportCards>
      <p className="text-xs text-muted-foreground">{g.ga4Footnote}</p>
    </div>}
    {search && <div className="space-y-4">
      <section className="cb-pane rounded-[24px] p-5 sm:p-6">
        <h3 className="mb-4 text-lg font-semibold tracking-tight">{g.gscSectionTitle}</h3>
        <Metrics items={[
          { label: g.clicks, value: format(search.clicks) },
          { label: g.impressions, value: format(search.impressions) },
          { label: g.ctr, value: percent.format(search.ctr) },
          { label: g.averagePosition, value: search.averagePosition ? search.averagePosition.toFixed(1) : "—" },
        ]} />
      </section>
      <Trend title={g.searchOverTime} points={search.trend} measures={searchMeasures} />
      <SearchOpportunity items={search.opportunityQueries} />
      <ReportCards>
        <Ranking title={g.topSearchQueries} unit={g.clicks} items={search.topQueries.map((p) => ({ label: p.query, count: p.clicks, detail: g.impressionsCount.replace("{n}", format(p.impressions)) }))} emptyLabel={g.noDataPeriod} />
        <Ranking title={g.topSearchPages} unit={g.clicks} items={search.pages.map((p) => ({ label: p.label, count: p.clicks, detail: g.impressionsAndPosition.replace("{impressions}", format(p.impressions)).replace("{position}", p.position.toFixed(1)) }))} emptyLabel={g.noDataPeriod} />
        <Ranking title={g.searchCountries} unit={g.clicks} items={search.countries.map((p) => ({ label: p.label, count: p.clicks, detail: g.impressionsCount.replace("{n}", format(p.impressions)) }))} emptyLabel={g.noDataPeriod} />
        <Distribution title={g.searchDevices} unit={g.clicks} items={search.devices.map((p) => ({ label: p.label, count: p.clicks }))} emptyLabel={g.noDataPeriod} otherLabel={g.other} />
      </ReportCards>
    </div>}
  </div>;
}
