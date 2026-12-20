import { notFound } from "next/navigation";
import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { getProductAnalytics } from "@/lib/analytics";
import { PageHeader } from "@/components/shell/page-header";
import { CorbelLand, CorbelStatStrip } from "@/components/corbel-dashboard";
import { RangeTabs } from "@/components/analytics/range-tabs";
import { ViewsClicksChart } from "@/components/analytics/views-clicks-chart";
import { RankBarChart } from "@/components/analytics/rank-bar-chart";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { MetricTitle } from "@/components/shared/info-tip";
import { getDictionary } from "@/lib/i18n";

const ALLOWED = new Set(["7", "14", "30", "90"]);

export default async function ProductAnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ range?: string }>;
}) {
  const { id } = await params;
  const { tenantId } = await getTenantFromSession();
  const product = await prisma.product.findFirst({
    where: { id, tenantId },
    select: { id: true, name: true, model: true, tenant: { select: { slug: true } } },
  });
  if (!product) notFound();

  const sp = await searchParams;
  const rangeStr = sp.range && ALLOWED.has(sp.range) ? sp.range : "30";
  const days = Number(rangeStr);
  const data = await getProductAnalytics(tenantId, product.id, days, product.tenant.slug === "kawada");
  const dict = await getDictionary();

  return (
    <div className="corbel-stagger">
      <PageHeader
        eyebrow={product.model}
        title={product.name}
        description={dict.analytics.lastDays.replace("{days}", String(days))}
        backHref={`/products/${product.id}/edit`}
        backLabel={dict.actions.back}
        action={<RangeTabs current={rangeStr} basePath={`/products/${product.id}/analytics`} />}
      />

      <CorbelStatStrip
        label="Product analytics summary"
        stats={[
          { label: dict.overview.productViews, value: data.views.value },
          { label: dict.overview.productClicks, value: data.clicks.value },
          { label: dict.analytics.clickThrough, value: data.ctr.value, format: "percent" },
        ]}
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <CorbelLand i={1} as="div" className="lg:col-span-2">
          <Card>
            <CardHeader>
              <MetricTitle title={dict.analytics.viewsVsClicksTime} info={dict.help.viewsVsClicks} />
            </CardHeader>
            <CardContent>
              <ViewsClicksChart data={data.byDay} />
            </CardContent>
          </Card>
        </CorbelLand>

        <CorbelLand i={2} as="div">
          <Card>
            <CardHeader>
              <MetricTitle title={dict.analytics.topReferrers} info={dict.help.topReferrers} />
            </CardHeader>
            <CardContent>
              <RankBarChart
                data={data.referrers.slice(0, 6).map((r) => ({ name: r.source ?? dict.enquiryAnalytics.unknownSource, count: r.count }))}
                dataKey="count"
                seriesName={dict.analytics.topReferrers}
                color="var(--chart-1)"
                height={260}
              />
            </CardContent>
          </Card>
        </CorbelLand>
      </div>
    </div>
  );
}
