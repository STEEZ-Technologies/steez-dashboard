import type { TrafficBreakdown, TrafficEvent, TrafficPage, TrafficPoint, SearchBreakdown, SearchPoint } from "./google-report-types";
import type { SearchReport } from "./google-search-report";

export type GaReport = {
  rows?: Array<{ dimensionValues?: Array<{ value: string }>; metricValues?: Array<{ value: string }> }>;
};

export function createRequestQueue(concurrency = 4) {
  let active = 0;
  const waiting: Array<() => void> = [];
  return async function run<T>(task: () => Promise<T>): Promise<T> {
    if (active >= concurrency) await new Promise<void>((resolve) => waiting.push(resolve));
    else active++;
    try { return await task(); }
    finally {
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  };
}

export function gaRows(report: GaReport | null) {
  return (report?.rows ?? []).map((row) => ({
    label: row.dimensionValues?.[0]?.value ?? "",
    values: (row.metricValues ?? []).map((metric) => {
      const value = Number(metric.value);
      return Number.isFinite(value) ? value : 0;
    }),
  }));
}

export function gaDate(value: string) {
  return /^\d{8}$/.test(value) ? `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}` : "";
}

export function trafficTrend(report: GaReport | null): TrafficPoint[] {
  return gaRows(report).map(({ label, values }) => ({
    date: gaDate(label), activeUsers: values[0] ?? 0, sessions: values[1] ?? 0, pageViews: values[2] ?? 0,
  })).filter((row) => row.date).sort((a, b) => a.date.localeCompare(b.date));
}

export function trafficBreakdown(report: GaReport | null): TrafficBreakdown[] {
  return gaRows(report).filter((row) => row.label && row.label !== "(not set)")
    .map(({ label, values }) => ({ label, count: values[0] ?? 0 }));
}

export function trafficPages(report: GaReport | null): TrafficPage[] {
  return gaRows(report).filter((row) => row.label && row.label !== "(not set)")
    .map(({ label, values }) => ({ path: label, count: values[0] ?? 0, keyEvents: values[1] ?? 0 }));
}

export function trafficEvents(report: GaReport | null): TrafficEvent[] {
  return gaRows(report).filter((row) => row.label)
    .map(({ label, values }) => ({ name: label, events: values[0] ?? 0, keyEvents: values[1] ?? 0 }));
}

export function searchTrend(report: SearchReport | null): SearchPoint[] {
  return (report?.rows ?? []).filter((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.keys?.[0] ?? ""))
    .map((row) => ({ date: row.keys![0], clicks: row.clicks, impressions: row.impressions }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function searchBreakdown(report: SearchReport | null): SearchBreakdown[] {
  return (report?.rows ?? []).filter((row) => row.keys?.[0])
    .map((row) => ({ label: row.keys![0], clicks: row.clicks, impressions: row.impressions, position: row.position }));
}

export function searchOpportunities(report: SearchReport | null) {
  return (report?.rows ?? []).filter((row) => row.keys?.[0] && row.impressions > 0)
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 12)
    .map((row) => ({ query: row.keys![0], clicks: row.clicks, impressions: row.impressions }));
}
