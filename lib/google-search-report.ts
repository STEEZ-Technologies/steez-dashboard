export type SearchRow = {
  keys?: string[];
  clicks: number;
  impressions: number;
  position: number;
};

export type SearchReport = { rows?: SearchRow[] };

export function summarizeSearchReport(report: SearchReport, queries: SearchReport) {
  const rows = report.rows ?? [];
  const clicks = rows.reduce((sum, row) => sum + Number(row.clicks), 0);
  const impressions = rows.reduce((sum, row) => sum + Number(row.impressions), 0);
  return {
    clicks,
    impressions,
    ctr: impressions ? clicks / impressions : 0,
    averagePosition: impressions
      ? rows.reduce((sum, row) => sum + Number(row.position) * Number(row.impressions), 0) / impressions
      : 0,
    topQueries: (queries.rows ?? []).map((row) => ({
      query: row.keys?.[0] ?? "",
      clicks: Number(row.clicks),
      impressions: Number(row.impressions),
    })),
  };
}
