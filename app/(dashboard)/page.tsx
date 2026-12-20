import Link from "next/link";
import { redirect } from "next/navigation";
import { PLATFORM_TENANT_SLUG } from "@/lib/super-admin";
import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import {
  getKpis,
  getViewsVsClicksByDay,
  getPageViewsByDay,
  getRecentActivity,
  getWeeklyDigest,
  getTopProductsByViews,
  getTopProductsByClicks,
  getTopReferrers,
  getDeviceBreakdown,
  getTopCountries,
  getProductPerformance,
  getEntryPages,
  getVisitLanguages,
  productsByCtr,
  zeroViewProducts,
  viewedNotClickedProducts,
} from "@/lib/analytics";
import { getPublishState } from "@/lib/publish";
import { PublishBanner } from "@/components/shell/publish-banner";
import { PageHeader } from "@/components/shell/page-header";
import { CorbelKpis, CorbelLand } from "@/components/corbel-dashboard";
import { WeeklyDigest } from "@/components/overview/weekly-digest";
import { KawadaEnquiries } from "@/components/overview/kawada-enquiries";
import { enquiryFilters, type EnquirySearch } from "@/lib/kawada-enquiry-options";
import { getKawadaFunnel, getKawadaEnquiryReport } from "@/lib/kawada-enquiry-report";
import { DealsCard } from "@/components/overview/deals-card";
import { reportPeriod } from "@/lib/enquiry-query";
import { getDealStats, getEnquiryMarkets } from "@/lib/leads-stats";
import { EnquiryMarkets } from "@/components/overview/enquiry-markets";
import { RangeTabs } from "@/components/analytics/range-tabs";
import { ExportMenu } from "@/components/analytics/export-menu";
import { ViewsClicksChart } from "@/components/analytics/views-clicks-chart";
import { RankBarChart } from "@/components/analytics/rank-bar-chart";
import { BarList } from "@/components/analytics/bar-list";
import { DevicePie } from "@/components/analytics/device-pie";
import { ShareDonut } from "@/components/analytics/share-donut";
import { ActivityFeed } from "@/components/analytics/activity-feed";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/link-button";
import { getDictionary, getLocale } from "@/lib/i18n";
import { MetricTitle } from "@/components/shared/info-tip";
import { humanizePath } from "@/lib/analytics-helpers";
import { dashboardDemo } from "@/lib/dashboard-demo";

const ALLOWED = new Set(["7", "14", "30", "90"]);

// Sites whose visit id is held in memory and dies on a reload or new tab
// (KomiBright stores nothing on the visitor's device), so a distinct session
// is a visit, not a person. Konlito's id persists in localStorage, so there it
// is a visitor.
const SESSION_IS_VISIT = new Set(["komibright"]);

// Overview and Analytics are one page: the headline numbers first, then the
// breakdowns that used to live on /analytics (which now redirects here).
export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<EnquirySearch>;
}) {
  const { tenantId, role } = await getTenantFromSession();
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
  // STEEZ's workspace has no catalog or analytics of its own.
  if (tenant.slug === PLATFORM_TENANT_SLUG) redirect("/admin");
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const publishState = await getPublishState(tenantId);
  const sp = await searchParams;
  const rangeStr = typeof sp.range === "string" && ALLOWED.has(sp.range) ? sp.range : "30";
  const days = Number(rangeStr);
  const isKawada = tenant.slug === "kawada";
  const filters = enquiryFilters(sp);
  const period = reportPeriod(days);
  let isDemo = sp.demo === "1";

  /* eslint-disable prefer-const -- demo preview replaces selected query results */
  let [
    kpis,
    series,
    pv,
    activity,
    digest,
    byViews,
    byClicks,
    referrers,
    devices,
    countries,
    performance,
    deals,
    markets,
    enquiryCount,
    entryPages,
    languages,
    funnel,
    enquiryReport,
  ] = await Promise.all([
    getKpis(tenantId, days),
    getViewsVsClicksByDay(tenantId, days),
    getPageViewsByDay(tenantId, days),
    getRecentActivity(tenantId, 10),
    getWeeklyDigest(tenantId, isKawada, tenant.slug === "komibright" ? days as 7 | 30 | 90 : 7),
    getTopProductsByViews(tenantId, days),
    getTopProductsByClicks(tenantId, days),
    getTopReferrers(tenantId, days, 8, isKawada),
    getDeviceBreakdown(tenantId, days),
    getTopCountries(tenantId, days),
    getProductPerformance(tenantId, days),
    getDealStats(tenantId, period),
    isKawada ? null : getEnquiryMarkets(tenantId, period),
    prisma.lead.count({ where: { tenantId, status: { not: "ARCHIVED" } } }),
    getEntryPages(tenantId, days),
    getVisitLanguages(tenantId, days),
    isKawada ? getKawadaFunnel(tenantId, period) : null,
    isKawada ? getKawadaEnquiryReport(tenantId, period, filters) : null,
  ]);
  /* eslint-enable prefer-const */
  isDemo ||= sp.demo !== "0" && kpis.pageViews.value === 0 && kpis.productViews.value === 0;
  if (isDemo) {
    const demo = dashboardDemo(days, period.end, performance);
    kpis = demo.kpis;
    series = demo.series;
    pv = demo.pv;
    activity = demo.activity;
    byViews = demo.byViews;
    byClicks = demo.byClicks;
    referrers = demo.referrers;
    devices = demo.devices;
    countries = demo.countries;
    performance = demo.performance;
    entryPages = demo.entryPages;
    languages = demo.languages;
    funnel = isKawada ? demo.funnel : null;
    digest = { ...digest, kpis: demo.kpis, topByViews: demo.byViews, topByClicks: demo.byClicks, referrers: demo.referrers };
  }
  // A site that doesn't send enquiries here yet (KomiBright's copy is off until
  // its privacy policy covers it) would only show a wall of zeros; the sales
  // cards appear with its first enquiry.
  const showSales = enquiryCount > 0;

  const pvSpark = pv.map((d) => d.count);
  const viewSpark = series.map((d) => d.views);
  const clickSpark = series.map((d) => d.clicks);
  const noViews = zeroViewProducts(performance);
  const noClicks = viewedNotClickedProducts(performance);
  const byCtr = productsByCtr(performance);
  const pathLabels = {
    home: dict.overview.pathHome,
    category: dict.overview.pathCategory,
    product: dict.overview.pathProduct,
  };
  const languageName = new Intl.DisplayNames([locale], { type: "language" });
  // A single-language site (Konlito) would show one 100% bar — say nothing.
  const showLanguages = languages.length > 1;

  return (
    <div className="corbel-overview">
      {isDemo && (
        <div className="cb-pane mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-sm">
          <span>
            <strong>{locale === "zh" ? "演示预览" : "Demo preview"}</strong> ·{" "}
            {locale === "zh"
              ? "示例数据，非真实客户数据"
              : "Sample figures, not customer data"}
          </span>
          <Link
            href="/?demo=0"
            className="rounded-full bg-[var(--cb-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--cb-primary-ink)] transition-opacity hover:opacity-85"
          >
            {locale === "zh" ? "查看实时数据" : "View live data"}
          </Link>
        </div>
      )}
      <PublishBanner
        pendingCount={publishState.pendingCount}
        configured={publishState.configured}
        canPublish={role === "OWNER"}
      />
      <PageHeader
        eyebrow={dict.pages.overview.eyebrow}
        title={dict.pages.overview.title}
        description={dict.overview.subtitle
          .replace("Konlito", tenant.name)
          .replace("30", String(days))}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <RangeTabs current={rangeStr} basePath="/" />
            <ExportMenu
              range={rangeStr}
              label={dict.actions.export}
              zh={locale === "zh"}
              demo={isDemo}
            />
          </div>
        }
      />

      <CorbelKpis
        featured={tenant.slug === "komibright" || tenant.slug === "kawada"}
        pageViews={kpis.pageViews}
        productViews={kpis.productViews}
        productClicks={kpis.productClicks}
        ctr={kpis.ctr}
        labels={{pageViews:dict.overview.pageViews,productViews:dict.overview.productViews,productClicks:dict.overview.productClicks,ctr:dict.overview.ctr}}
        sparks={{pageViews:pvSpark,productViews:viewSpark,productClicks:clickSpark}}
      />

      {(tenant.slug === "komibright" || tenant.slug === "kawada") && (
        <CorbelLand i={1} as="div" className="mb-5 mt-4">
          <WeeklyDigest digest={digest} featured days={days as 7 | 30 | 90} />
        </CorbelLand>
      )}

      {showSales && (
        <>
          <div className="mt-4">
            <DealsCard stats={deals} period={period} days={days} dict={dict} />
          </div>

          {markets && <div className="mt-4">
            <EnquiryMarkets
              countries={markets.countries}
              sources={markets.sources}
              period={period}
              dict={dict}
              locale={locale}
            />
          </div>}
        </>
      )}

      <CorbelLand i={2} as="div" className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="flex flex-col lg:col-span-2">
          <CardHeader>
            <MetricTitle title={dict.overview.viewsVsClicks} info={dict.help.viewsVsClicks} />
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            <ViewsClicksChart data={series} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <MetricTitle title={dict.overview.recentActivity} info={dict.help.recentActivity} />
          </CardHeader>
          <CardContent>
            <ActivityFeed items={activity} dict={dict} now={period.end.getTime()} />
          </CardContent>
        </Card>
      </CorbelLand>

      <CorbelLand i={3} as="div" className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <MetricTitle title={dict.analytics.topByViews} info={dict.help.topByViews} />
          </CardHeader>
          <CardContent>
            <RankBarChart
              data={byViews}
              dataKey="views"
              seriesName={dict.overview.productViews}
              color="var(--chart-1)"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <MetricTitle title={dict.analytics.topByClicks} info={dict.help.topByClicks} />
          </CardHeader>
          <CardContent>
            <RankBarChart
              data={byClicks}
              dataKey="clicks"
              seriesName={dict.overview.productClicks}
              color="var(--chart-2)"
            />
          </CardContent>
        </Card>
      </CorbelLand>

      {isDemo && funnel && (
        <CorbelLand i={4} as="div" className="my-4">
          <Card><CardHeader><CardTitle>{dict.enquiryAnalytics.title}</CardTitle><p className="text-sm text-muted-foreground">{locale === "zh" ? "示例询盘转化漏斗" : "Sample enquiry journey"}</p></CardHeader><CardContent><dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{(["visits", "product", "started", "submitted"] as const).map(step => <div key={step} className="rounded-xl bg-[var(--cb-well)] p-3.5"><dt className="text-sm text-muted-foreground">{dict.enquiryAnalytics[step]}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{funnel[step].toLocaleString(locale)}</dd></div>)}</dl></CardContent></Card>
        </CorbelLand>
      )}
      {!isDemo && funnel && enquiryReport && (
        <CorbelLand i={4} as="div" className="my-4">
          <KawadaEnquiries funnel={funnel} report={enquiryReport} period={period} filters={filters} range={rangeStr} dict={dict} locale={locale} />
        </CorbelLand>
      )}

      <CorbelLand i={4} as="div" className="mt-4">
      <Card>
        <CardHeader>
          <CardTitle>{dict.analytics.needsAttention}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {dict.analytics.needsAttentionHelp}
          </p>
        </CardHeader>
        <CardContent>
          {noViews.length === 0 && noClicks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {dict.analytics.allProductsEngaged}
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <p className="eyebrow">{dict.analytics.zeroViews}</p>
                <p className="mb-2 text-xs text-muted-foreground">
                  {dict.analytics.zeroViewsHelp}
                </p>
                {noViews.length === 0 ? (
                  <p className="text-sm text-muted-foreground">—</p>
                ) : (
                  <ul className="divide-y divide-border/60">
                    {noViews.slice(0, 8).map((p) => (
                      <li key={p.productId} className="py-1.5 text-sm">
                        <Link
                          href={`/products/${p.productId}/edit`}
                          className="font-medium hover:underline"
                        >
                          {p.name}
                        </Link>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {p.model}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="eyebrow">{dict.analytics.viewedNotClicked}</p>
                <p className="mb-2 text-xs text-muted-foreground">
                  {dict.analytics.viewedNotClickedHelp}
                </p>
                {noClicks.length === 0 ? (
                  <p className="text-sm text-muted-foreground">—</p>
                ) : (
                  <ul className="divide-y divide-border/60">
                    {noClicks.slice(0, 8).map((p) => (
                      <li
                        key={p.productId}
                        className="flex items-baseline justify-between gap-2 py-1.5 text-sm"
                      >
                        <Link
                          href={`/products/${p.productId}/edit`}
                          className="font-medium hover:underline"
                        >
                          {p.name}
                        </Link>
                        <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                          {p.views} {dict.analytics.viewsLabel}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      </CorbelLand>

      <CorbelLand i={5} as="div" className="mt-4 grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <MetricTitle title={dict.analytics.devices} info={dict.help.devices} />
          </CardHeader>
          <CardContent>
            <DevicePie data={devices} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <MetricTitle title={dict.analytics.topReferrers} info={isKawada ? dict.enquiryAnalytics.sourceHelp : dict.help.topReferrers} />
          </CardHeader>
          <CardContent>
            <RankBarChart
              data={referrers.slice(0, 6).map((r) => ({ name: r.source ?? dict.enquiryAnalytics.unknownSource, count: r.count }))}
              dataKey="count"
              seriesName={dict.analytics.topReferrers}
              color="var(--chart-1)"
              height={240}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <MetricTitle title={isKawada ? dict.enquiryAnalytics.trafficCountries : dict.analytics.topCountries} info={dict.help.topCountries} />
          </CardHeader>
          <CardContent>
            <RankBarChart
              data={countries.slice(0, 6).map((c) => ({ name: c.country, count: c.count }))}
              dataKey="count"
              seriesName={isKawada ? dict.enquiryAnalytics.trafficCountries : dict.analytics.topCountries}
              color="var(--chart-3)"
              height={240}
            />
          </CardContent>
        </Card>
      </CorbelLand>

      <CorbelLand i={6} as="div" className="mt-4 grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <MetricTitle title={dict.analytics.entryPages} info={dict.help.entryPages} />
          </CardHeader>
          <CardContent>
            <BarList
              items={entryPages.map((e) => ({
                label: e.path,
                count: e.count,
                node: e.name ?? humanizePath(e.path, pathLabels),
              }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <MetricTitle title={dict.analytics.productCtr} info={dict.help.productCtr} />
          </CardHeader>
          <CardContent>
            <RankBarChart
              data={byCtr.slice(0, 6).map((p) => ({ name: p.name, ctr: p.ctr ?? 0 }))}
              dataKey="ctr"
              seriesName={`${dict.analytics.productCtr} (%)`}
              color="var(--chart-2)"
              height={240}
            />
          </CardContent>
        </Card>
        {showLanguages && (
          <Card>
            <CardHeader>
              <MetricTitle title={dict.analytics.languages} info={dict.help.languages} />
            </CardHeader>
            <CardContent>
              <ShareDonut
                centerLabel={dict.analytics.languages}
                items={languages.map((l) => ({
                  label: languageName.of(l.lang) ?? l.lang,
                  value: l.count,
                }))}
              />
            </CardContent>
          </Card>
        )}
      </CorbelLand>

      {tenant.slug !== "komibright" && (
        <CorbelLand i={7} as="div" className="mt-4">
          <WeeklyDigest digest={digest} featured={tenant.slug === "kawada"} />
        </CorbelLand>
      )}
    </div>
  );
}
