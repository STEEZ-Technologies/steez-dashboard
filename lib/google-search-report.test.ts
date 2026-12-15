import { describe, expect, it } from "vitest";
import { summarizeSearchReport } from "./google-search-report";

describe("summarizeSearchReport", () => {
  it("reads Search Console rows from response objects", () => {
    const result = summarizeSearchReport(
      { rows: [
        { clicks: 10, impressions: 100, position: 2 },
        { clicks: 5, impressions: 50, position: 5 },
      ] },
      { rows: [{ keys: ["water filter"], clicks: 4, impressions: 30, position: 3 }] },
    );
    expect(result).toEqual({
      clicks: 15,
      impressions: 150,
      ctr: 0.1,
      averagePosition: 3,
      topQueries: [{ query: "water filter", clicks: 4, impressions: 30 }],
    });
  });

  it("handles responses without rows", () => {
    expect(summarizeSearchReport({}, {})).toEqual({
      clicks: 0, impressions: 0, ctr: 0, averagePosition: 0, topQueries: [],
    });
  });
});
