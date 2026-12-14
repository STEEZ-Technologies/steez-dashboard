import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { getGoogleAccessToken, googleApi } from "@/lib/google-analytics";

type GaReport = { rows?: Array<{ dimensionValues?: Array<{ value: string }>; metricValues?: Array<{ value: string }> }> };
type SearchReport = Array<{ keys?: string[]; clicks: number; impressions: number; ctr: number; position: number }>;

export async function GET(request: Request) {
  const { tenantId } = await getTenantFromSession();
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { slug: true } });
  if (tenant.slug !== "komibright") return Response.json({ error: "Not found" }, { status: 404 });
  const auth = await getGoogleAccessToken(tenantId);
  if (!auth) return Response.json({ error: "Google is not connected" }, { status: 409 });
  const url = new URL(request.url);
  const days = [7, 30, 90].includes(Number(url.searchParams.get("days"))) ? Number(url.searchParams.get("days")) : 30;
  const startDate = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const endDate = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const calls: Array<Promise<unknown>> = [];

  if (auth.connection.ga4PropertyId) {
    calls.push(googleApi<GaReport>(`https://analyticsdata.googleapis.com/v1beta/properties/${auth.connection.ga4PropertyId}:runReport`, auth.accessToken, {
      method: "POST",
      body: JSON.stringify({ dateRanges: [{ startDate: `${days}daysAgo`, endDate: "yesterday" }], metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "screenPageViews" }] }),
    }));
  } else calls.push(Promise.resolve(null));

  if (auth.connection.searchConsoleSiteUrl) {
    const site = encodeURIComponent(auth.connection.searchConsoleSiteUrl);
    calls.push(googleApi<SearchReport>(`https://www.googleapis.com/webmasters/v3/sites/${site}/searchAnalytics/query`, auth.accessToken, {
      method: "POST", body: JSON.stringify({ startDate, endDate, rowLimit: 1000 }),
    }));
    calls.push(googleApi<SearchReport>(`https://www.googleapis.com/webmasters/v3/sites/${site}/searchAnalytics/query`, auth.accessToken, {
      method: "POST", body: JSON.stringify({ startDate, endDate, dimensions: ["query"], rowLimit: 5 }),
    }));
  } else {
    calls.push(Promise.resolve([]), Promise.resolve([]));
  }

  try {
    const [ga, searchRows, queries] = await Promise.all(calls) as [GaReport | null, SearchReport, SearchReport];
    const metrics = ga?.rows?.[0]?.metricValues?.map((entry) => Number(entry.value)) ?? [];
    const clicks = searchRows.reduce((sum, row) => sum + Number(row.clicks), 0);
    const impressions = searchRows.reduce((sum, row) => sum + Number(row.impressions), 0);
    return Response.json({
      days,
      ga4: auth.connection.ga4PropertyId ? { activeUsers: metrics[0] ?? 0, sessions: metrics[1] ?? 0, pageViews: metrics[2] ?? 0 } : null,
      searchConsole: auth.connection.searchConsoleSiteUrl ? {
        clicks, impressions,
        ctr: impressions ? clicks / impressions : 0,
        averagePosition: impressions ? searchRows.reduce((sum, row) => sum + Number(row.position) * Number(row.impressions), 0) / impressions : 0,
        topQueries: queries.map((row) => ({ query: row.keys?.[0] ?? "", clicks: Number(row.clicks), impressions: Number(row.impressions) })),
      } : null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load Google reports";
    return Response.json({ error: message }, { status: 502 });
  }
}
