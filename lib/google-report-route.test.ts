import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  googleApi: vi.fn(),
  token: vi.fn(),
  tenant: vi.fn(),
}));

vi.mock("@/lib/tenant", () => ({ getTenantFromSession: async () => ({ tenantId: "tenant" }) }));
vi.mock("@/lib/db", () => ({ prisma: { tenant: { findUniqueOrThrow: mocks.tenant } } }));
vi.mock("@/lib/google-analytics", () => ({ googleApi: mocks.googleApi, getGoogleAccessToken: mocks.token }));

import { GET } from "@/app/api/google/report/route";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.tenant.mockResolvedValue({ slug: "komibright" });
  mocks.token.mockResolvedValue({ accessToken: "test", connection: { ga4PropertyId: "123456", searchConsoleSiteUrl: "sc-domain:example.com" } });
  mocks.googleApi.mockImplementation(async (url: string, _token: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (url.includes("analyticsdata")) {
      const dimension = body.dimensions?.[0]?.name;
      return { rows: [{ dimensionValues: [{ value: dimension === "date" ? "20261201" : "example" }],
        metricValues: body.metrics.map(() => ({ value: "3" })) }] };
    }
    return { rows: [{ keys: [body.dimensions?.[0] === "date" ? "2026-12-01" : "example"], clicks: 4, impressions: 20, position: 2 }] };
  });
});

describe("Google report route", () => {
  it("returns traffic and search breakdowns for the selected period", async () => {
    const response = await GET(new Request("https://dashboard.example/api/google/report?days=7"));
    const report = await response.json();
    expect(response.status).toBe(200);
    expect(report.days).toBe(7);
    expect(report.warnings).toEqual([]);
    expect(report.ga4.totals.sessions).toBe(3);
    expect(report.ga4.trend[0].date).toBe("2026-12-01");
    expect(report.ga4.sources).toHaveLength(1);
    expect(report.searchConsole.clicks).toBe(4);
    expect(report.searchConsole.pages).toHaveLength(1);
    expect(report.searchConsole.topQueries[0].query).toBe("example");
  });

  it("supports the 14-day period", async () => {
    const response = await GET(new Request("https://dashboard.example/api/google/report?days=14"));
    const report = await response.json();
    expect(response.status).toBe(200);
    expect(report.days).toBe(14);
  });

  it("keeps other reports when one Google request fails", async () => {
    const original = mocks.googleApi.getMockImplementation()!;
    mocks.googleApi.mockImplementation(async (url: string, _token: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (body.dimensions?.[0] === undefined && url.includes("analyticsdata")) throw new Error("unavailable");
      return original(url, _token, init);
    });
    const response = await GET(new Request("https://dashboard.example/api/google/report"));
    const report = await response.json();
    expect(report.ga4.totals).toBeNull();
    expect(report.warnings).toContain("GA4 totals");
    expect(report.searchConsole.clicks).toBe(4);
  });

  it("rejects other tenants before requesting Google data", async () => {
    mocks.tenant.mockResolvedValue({ slug: "kawada" });
    const response = await GET(new Request("https://dashboard.example/api/google/report"));
    expect(response.status).toBe(404);
    expect(mocks.googleApi).not.toHaveBeenCalled();
  });
});
