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
  const days = ["7", "30", "90"].includes(rangeStr) ? Number(rangeStr) : 30;
  const since = daysAgo(days);
  const stamp = new Date().toISOString().slice(0, 10);

  if (format === "report" || format === "html") {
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
      getTopProductsByViews(tenantId, days, 6),
      getTopProductsByClicks(tenantId, days, 6),
      getTopCountries(tenantId, days, 6),
      getTopReferrers(tenantId, days, 6, isKawada),
      getDeviceBreakdown(tenantId, days),
      prisma.lead.groupBy({
        by: ["status"],
        where: { tenantId, createdAt: { gte: since } },
        _count: { _all: true },
      }),
    ]);
    /* eslint-enable prefer-const */

    if (useDemo || (kpis.pageViews.value === 0 && kpis.productViews.value === 0)) {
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
      topByViews: byViews.map((p) => ({
        name: p.name,
        count: p.views,
      })),
      topByClicks: byClicks.map((p) => ({
        name: p.name,
        count: p.clicks,
      })),
      countries: countries.map((c) => ({ label: c.country, count: c.count })),
      referrers: referrers.map((r) => ({ label: r.source ?? "Direct", count: r.count })),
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

  const header = [
    "timestamp",
    "type",
    "event",
    "path",
    "product",
    "finish",
    "referrer",
    "country",
    "sessionId",
  ];
  const lines = [header.join(",")];

  for (const pv of pageViews) {
    lines.push(
      [
        pv.createdAt.toISOString(),
        "page_view",
        "",
        pv.path,
        "",
        "",
        pv.referrer,
        pv.country,
        pv.sessionId,
      ]
        .map(csvCell)
        .join(","),
    );
  }

  for (const e of productEvents) {
    lines.push(
      [
        e.createdAt.toISOString(),
        "product_event",
        e.eventType,
        e.path,
        e.product?.name ?? "",
        e.finishKey,
        e.referrer,
        "",
        e.sessionId,
      ]
        .map(csvCell)
        .join(","),
    );
  }

  const csv = lines.join("\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="steez-analytics-${days}d-${stamp}.csv"`,
    },
  });
}
