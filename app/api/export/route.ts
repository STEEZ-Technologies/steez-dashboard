import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import {
  getDeviceBreakdown,
  getKpis,
  getProductPerformance,
  getTopCountries,
  getTopProductsByClicks,
  getTopProductsByViews,
  getTopReferrers,
  getUniqueVisitorCount,
  getViewsVsClicksByDay,
} from "@/lib/analytics";
import { dashboardDemo } from "@/lib/dashboard-demo";
import { OPEN_LEAD_STATUSES } from "@/lib/enquiry-query";
import { renderAnalyticsReportHtml } from "@/lib/export-report-html";

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

// Auth'd, tenant-scoped analytics export:
// - format=report → styled executive HTML report (Print / Save as PDF)
// - format=html   → standalone downloadable .html report
// - format=csv    → raw tracked events CSV (default)
export async function GET(request: Request) {
  const { tenantId } = await getTenantFromSession();
  const url = new URL(request.url);
  const rangeStr = url.searchParams.get("range") ?? "30";
  const format = (url.searchParams.get("format") ?? "csv").toLowerCase();
  const useDemo = url.searchParams.get("demo") === "1";
  const days = ["7", "14", "30", "90"].includes(rangeStr) ? Number(rangeStr) : 30;
  const since = daysAgo(days);
  const stamp = new Date().toISOString().slice(0, 10);

  const tenant = await prisma.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: { name: true, slug: true, siteUrl: true },
  });
  const isKawada = tenant.slug === "kawada";

  /* eslint-disable prefer-const -- demo fallback overrides analytics series */
  let [
    kpis,
    uniqueVisitors,
    series,
    byViews,
    byClicks,
    countries,
    referrers,
    devices,
    leadTotals,
  ] = await Promise.all([
    getKpis(tenantId, days),
    getUniqueVisitorCount(tenantId, days),
    getViewsVsClicksByDay(tenantId, days),
    getTopProductsByViews(tenantId, days, 8),
    getTopProductsByClicks(tenantId, days, 8),
    getTopCountries(tenantId, days, 8),
    getTopReferrers(tenantId, days, 8, isKawada),
    getDeviceBreakdown(tenantId, days),
    prisma.lead.groupBy({
      by: ["status"],
      where: { tenantId, createdAt: { gte: since } },
      _count: { _all: true },
    }),
  ]);
  /* eslint-enable prefer-const */

  const isPreviewData =
    useDemo || (kpis.pageViews.value === 0 && kpis.productViews.value === 0);
  if (isPreviewData) {
    const perf = await getProductPerformance(tenantId, days);
    const demo = dashboardDemo(days, new Date(), perf);
    kpis = demo.kpis;
    uniqueVisitors = Math.round(demo.kpis.pageViews.value * 0.42);
    series = demo.series;
    byViews = demo.byViews;
    byClicks = demo.byClicks;
    countries = demo.countries;
    referrers = demo.referrers;
    devices = demo.devices;
  }

  const enquiriesTotal = leadTotals.reduce((s, r) => s + r._count._all, 0);
  const enquiriesOpen = leadTotals
    .filter((r) => OPEN_LEAD_STATUSES.some((s) => s === r.status))
    .reduce((s, r) => s + r._count._all, 0);
  const enquiriesWon =
    leadTotals.find((r) => r.status === "WON")?._count._all ?? 0;

  if (format === "report" || format === "html") {
    const html = renderAnalyticsReportHtml({
      tenantName: tenant.name,
      tenantSlug: tenant.slug,
      siteUrl: tenant.siteUrl,
      days,
      generatedAt: new Date(),
      kpis,
      uniqueVisitors,
      enquiriesTotal,
      enquiriesOpen,
      enquiriesWon,
      series,
      topByViews: byViews.slice(0, 6).map((p) => ({
        name: p.name,
        count: p.views,
      })),
      topByClicks: byClicks.slice(0, 6).map((p) => ({
        name: p.name,
        count: p.clicks,
      })),
      countries: countries.slice(0, 6).map((c) => ({ label: c.country, count: c.count })),
      referrers: referrers.slice(0, 6).map((r) => ({ label: r.source ?? "Direct", count: r.count })),
      devices: devices.map((d) => ({
        label: d.device.charAt(0).toUpperCase() + d.device.slice(1),
        count: d.count,
      })),
      downloadHref: `/api/export?range=${days}&format=html${useDemo ? "&demo=1" : ""}`,
    });

    const headers: Record<string, string> = {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
    };
    if (format === "html") {
      headers["Content-Disposition"] =
        `attachment; filename="${tenant.slug}-report-${days}d-${stamp}.html"`;
    }
    return new Response(html, { headers });
  }

  const [pageViews, productEvents] = await Promise.all([
    prisma.pageView.findMany({
      where: { tenantId, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      select: {
        createdAt: true,
        path: true,
        referrer: true,
        country: true,
        userAgent: true,
        sessionId: true,
      },
    }),
    prisma.productEvent.findMany({
      where: { tenantId, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      include: { product: { select: { slug: true, name: true } } },
    }),
  ]);

  const row = (...cells: unknown[]) => cells.map(csvCell).join(",");
  const lines: string[] = [
    row(tenant.name, `Analytics Summary (${days} days)${isPreviewData ? " · Demo preview" : ""}`, stamp),
    "",
    row("Metric", "Value", "Change vs prior period"),
    row("Page views", kpis.pageViews.value, kpis.pageViews.delta !== null ? `${(kpis.pageViews.delta * 100).toFixed(1)}%` : ""),
    row("Product views", kpis.productViews.value, kpis.productViews.delta !== null ? `${(kpis.productViews.delta * 100).toFixed(1)}%` : ""),
    row("Product clicks", kpis.productClicks.value, kpis.productClicks.delta !== null ? `${(kpis.productClicks.delta * 100).toFixed(1)}%` : ""),
    row("Click-through rate", `${(kpis.ctr.value * 100).toFixed(1)}%`, kpis.ctr.delta !== null ? `${(kpis.ctr.delta * 100).toFixed(1)}%` : ""),
    row("Unique visitors", uniqueVisitors, ""),
    row("Enquiries (total)", enquiriesTotal, ""),
    row("Enquiries (open)", enquiriesOpen, ""),
    row("Enquiries (won)", enquiriesWon, ""),
    "",
    row("Daily views vs clicks"),
    row("Date", "Product views", "Product clicks"),
    ...series.map((d) => row(d.date, d.views, d.clicks)),
    "",
    row("Top products by views"),
    row("Product", "Views"),
    ...byViews.map((p) => row(p.name, p.views)),
    "",
    row("Top products by clicks"),
    row("Product", "Clicks"),
    ...byClicks.map((p) => row(p.name, p.clicks)),
    "",
    row("Top countries"),
    row("Country", "Visits"),
    ...countries.map((c) => row(c.country, c.count)),
    "",
    row("Top referrers"),
    row("Source", "Visits"),
    ...referrers.map((r) => row(r.source ?? "Direct", r.count)),
    "",
    row("Devices"),
    row("Device", "Visits"),
    ...devices.map((d) => row(d.device, d.count)),
  ];

  if (pageViews.length > 0 || productEvents.length > 0) {
    lines.push(
      "",
      row("Raw tracked events"),
      row("timestamp", "type", "event", "path", "product", "finish", "referrer", "country", "sessionId"),
    );
    for (const pv of pageViews) {
      lines.push(
        row(
          pv.createdAt.toISOString(),
          "page_view",
          "",
          pv.path,
          "",
          "",
          pv.referrer,
          pv.country,
          pv.sessionId,
        ),
      );
    }
    for (const e of productEvents) {
      lines.push(
        row(
          e.createdAt.toISOString(),
          "product_event",
          e.eventType,
          e.path,
          e.product?.name ?? "",
          e.finishKey,
          e.referrer,
          "",
          e.sessionId,
        ),
      );
    }
  }

  const csv = lines.join("\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${tenant.slug}-analytics-${days}d-${stamp}.csv"`,
    },
  });
}
