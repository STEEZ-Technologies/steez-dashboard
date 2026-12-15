import { describe, expect, it } from "vitest";
import { createRequestQueue, gaDate, gaRows, searchBreakdown, searchOpportunities, searchTrend, trafficBreakdown, trafficEvents, trafficPages, trafficTrend } from "./google-report-helpers";

describe("Google report mapping", () => {
  it("maps GA dates, metrics, and missing values", () => {
    const report = { rows: [
      { dimensionValues: [{ value: "20261202" }], metricValues: [{ value: "12" }, { value: "15" }, { value: "30" }] },
      { dimensionValues: [{ value: "20261201" }], metricValues: [{ value: "4" }, { value: "bad" }] },
    ] };
    expect(gaDate("invalid")).toBe("");
    expect(gaRows(report)[1].values).toEqual([4, 0]);
    expect(trafficTrend(report)).toEqual([
      { date: "2026-12-01", activeUsers: 4, sessions: 0, pageViews: 0 },
      { date: "2026-12-02", activeUsers: 12, sessions: 15, pageViews: 30 },
    ]);
  });

  it("maps pages and events without inventing missing rows", () => {
    const report = { rows: [{ dimensionValues: [{ value: "/products/test" }], metricValues: [{ value: "8" }, { value: "2" }] }] };
    expect(trafficPages(report)).toEqual([{ path: "/products/test", count: 8, keyEvents: 2 }]);
    expect(trafficEvents(report)).toEqual([{ name: "/products/test", events: 8, keyEvents: 2 }]);
    expect(trafficBreakdown(null)).toEqual([]);
    expect(searchTrend(null)).toEqual([]);
    expect(searchBreakdown({ rows: [{ keys: ["mobile"], clicks: 2, impressions: 8, position: 3 }] }))
      .toEqual([{ label: "mobile", clicks: 2, impressions: 8, position: 3 }]);
  });

  it("sorts search dates and skips invalid keys", () => {
    expect(searchTrend({ rows: [
      { keys: ["2026-12-02"], clicks: 2, impressions: 9, position: 1 },
      { keys: ["2026-12-01"], clicks: 1, impressions: 5, position: 1 },
      { keys: ["other"], clicks: 0, impressions: 0, position: 1 },
    ] }).map((row) => row.date)).toEqual(["2026-12-01", "2026-12-02"]);
  });

  it("ranks opportunity queries by impressions", () => {
    expect(searchOpportunities({ rows: [
      { keys: ["low"], clicks: 8, impressions: 20, position: 1 },
      { keys: ["high"], clicks: 2, impressions: 200, position: 4 },
      { clicks: 0, impressions: 500, position: 2 },
    ] }).map((row) => row.query)).toEqual(["high", "low"]);
  });
});

describe("Google request queue", () => {
  it("limits concurrent requests and releases slots on failure", async () => {
    const run = createRequestQueue(2);
    let active = 0;
    let peak = 0;
    const tasks = Array.from({ length: 8 }, (_, i) => run(async () => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 2));
      active--;
      if (i === 2) throw new Error("failed");
      return i;
    }));
    const results = await Promise.allSettled(tasks);
    expect(peak).toBe(2);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
    expect(active).toBe(0);
  });
});
