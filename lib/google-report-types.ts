import type { summarizeSearchReport } from "./google-search-report";

export type ReportDays = 7 | 14 | 30 | 90;
export type TrafficTotals = {
  activeUsers: number;
  sessions: number;
  pageViews: number;
  newUsers: number;
  engagementRate: number;
  keyEvents: number;
};
export type TrafficPoint = { date: string; activeUsers: number; sessions: number; pageViews: number };
export type TrafficBreakdown = { label: string; count: number };
export type TrafficPage = { path: string; count: number; keyEvents: number };
export type TrafficEvent = { name: string; events: number; keyEvents: number };
export type SearchPoint = { date: string; clicks: number; impressions: number };
export type SearchBreakdown = { label: string; clicks: number; impressions: number; position: number };
export type GoogleReport = {
  days: ReportDays;
  warnings: string[];
  ga4: null | {
    totals: TrafficTotals | null;
    trend: TrafficPoint[];
    channels: TrafficBreakdown[];
    sources: TrafficBreakdown[];
    campaigns: TrafficBreakdown[];
    landingPages: TrafficPage[];
    productPages: TrafficBreakdown[];
    countries: TrafficBreakdown[];
    devices: TrafficBreakdown[];
    keyEvents: TrafficEvent[];
    leadEvents: TrafficEvent[];
  };
  searchConsole: null | (ReturnType<typeof summarizeSearchReport> & {
    opportunityQueries: Array<{ query: string; clicks: number; impressions: number }>;
    trend: SearchPoint[];
    pages: SearchBreakdown[];
    countries: SearchBreakdown[];
    devices: SearchBreakdown[];
  });
};
