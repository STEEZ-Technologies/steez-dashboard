import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { getGoogleAccessToken, googleApi } from "@/lib/google-analytics";
import { summarizeSearchReport, type SearchReport } from "@/lib/google-search-report";
import { createRequestQueue, gaRows, searchBreakdown, searchOpportunities, searchTrend, trafficBreakdown, trafficEvents, trafficPages, trafficTrend, type GaReport } from "@/lib/google-report-helpers";
import type { GoogleReport, ReportDays } from "@/lib/google-report-types";

export async function GET(request: Request) {
  const { tenantId } = await getTenantFromSession();
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { slug: true } });
  if (tenant.slug !== "komibright") return Response.json({ error: "Not found" }, { status: 404 });
  let auth: Awaited<ReturnType<typeof getGoogleAccessToken>>;
  try {
    auth = await getGoogleAccessToken(tenantId);
  } catch {
    return Response.json({ error: "Google access expired. Reconnect the account." }, { status: 401 });
  }
  if (!auth) return Response.json({ error: "Google is not connected" }, { status: 409 });
  const requested = Number(new URL(request.url).searchParams.get("days"));
  const days: ReportDays = requested === 7 || requested === 14 || requested === 90 ? requested : 30;
  const startDate = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const endDate = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const warnings: string[] = [];
  const run = createRequestQueue();
  async function optional<T>(label: string, request: Promise<T>): Promise<T | null> {
    try { return await request; }
    catch { warnings.push(label); return null; }
  }
  const result: GoogleReport = { days, warnings, ga4: null, searchConsole: null };

  if (auth.connection.ga4PropertyId) {
    const endpoint = `https://analyticsdata.googleapis.com/v1beta/properties/${auth.connection.ga4PropertyId}:runReport`;
    const token = auth.accessToken;
    function ga(metrics: string[], dimension?: string, limit = 10, extra: Record<string, unknown> = {}) {
      return run(() => googleApi<GaReport>(endpoint, token, {
        method: "POST",
        body: JSON.stringify({
          dateRanges: [{ startDate, endDate }],
          metrics: metrics.map((name) => ({ name })),
          ...(dimension ? { dimensions: [{ name: dimension }], limit: String(limit),
            orderBys: [{ metric: { metricName: metrics[0] }, desc: true }] } : {}),
          ...extra,
        }),
      }));
    }
    const [totals, trend, channels, sources, campaigns, landing, products, countries, devices, events, leads] = await Promise.all([
      optional("GA4 totals", ga(["activeUsers", "sessions", "screenPageViews", "newUsers", "engagementRate", "keyEvents"])),
      optional("Traffic trend", ga(["activeUsers", "sessions", "screenPageViews"], "date", 100)),
      optional("Traffic sources", ga(["sessions"], "sessionDefaultChannelGroup")),
      optional("Source / medium", ga(["sessions"], "sessionSourceMedium")),
      optional("Campaigns", ga(["sessions"], "sessionCampaignName")),
      optional("Landing pages", ga(["sessions", "keyEvents"], "landingPage")),
      optional("Product pages", ga(["screenPageViews"], "pagePath", 10, {
        dimensionFilter: { filter: { fieldName: "pagePath", stringFilter: { matchType: "CONTAINS", value: "/products/", caseSensitive: false } } },
      })),
      optional("Visitor countries", ga(["activeUsers"], "country")),
      optional("Visitor devices", ga(["activeUsers"], "deviceCategory")),
      optional("Key events", ga(["keyEvents", "eventCount"], "eventName", 10, {
        metricFilter: { filter: { fieldName: "keyEvents", numericFilter: { operation: "GREATER_THAN", value: { int64Value: "0" } } } },
      })),
      optional("Lead events", ga(["eventCount", "keyEvents"], "eventName", 10, {
        dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: ["generate_lead", "form_submit", "qualify_lead", "close_convert_lead"], caseSensitive: true } } },
      })),
    ]);
    const values = gaRows(totals)[0]?.values ?? [];
    result.ga4 = {
      totals: totals ? { activeUsers: values[0] ?? 0, sessions: values[1] ?? 0, pageViews: values[2] ?? 0,
        newUsers: values[3] ?? 0, engagementRate: values[4] ?? 0, keyEvents: values[5] ?? 0 } : null,
      trend: trafficTrend(trend), channels: trafficBreakdown(channels), sources: trafficBreakdown(sources),
      campaigns: trafficBreakdown(campaigns), landingPages: trafficPages(landing),
      productPages: trafficBreakdown(products), countries: trafficBreakdown(countries), devices: trafficBreakdown(devices),
      keyEvents: gaRows(events).filter((row) => row.label).map(({ label, values }) => ({
        name: label, events: values[1] ?? 0, keyEvents: values[0] ?? 0,
      })),
      leadEvents: trafficEvents(leads),
    };
  }

  if (auth.connection.searchConsoleSiteUrl) {
    const site = encodeURIComponent(auth.connection.searchConsoleSiteUrl);
    const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${site}/searchAnalytics/query`;
    const token = auth.accessToken;
    function search(dimension?: string, rowLimit = 10) {
      return run(() => googleApi<SearchReport>(endpoint, token, {
        method: "POST",
        body: JSON.stringify({ startDate, endDate, rowLimit, ...(dimension ? { dimensions: [dimension] } : {}) }),
      }));
    }
    const [totals, queries, trend, pages, countries, devices] = await Promise.all([
      optional("Search totals", search()),
      optional("Search queries", search("query", 1000)),
      optional("Search trend", search("date", 100)),
      optional("Search pages", search("page")),
      optional("Search countries", search("country")),
      optional("Search devices", search("device")),
    ]);
    if (totals) result.searchConsole = {
      ...summarizeSearchReport(totals, { rows: queries?.rows?.slice(0, 10) }),
      opportunityQueries: searchOpportunities(queries),
      trend: searchTrend(trend), pages: searchBreakdown(pages), countries: searchBreakdown(countries), devices: searchBreakdown(devices),
    };
  }
  warnings.sort();
  return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
}
