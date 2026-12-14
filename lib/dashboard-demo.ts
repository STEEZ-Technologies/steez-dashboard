import type { ActivityItem, Kpis, ProductPerformance } from "@/lib/analytics";

// Deterministic display data. Never written to database or sent through exports.
export function dashboardDemo(days: number, end: Date, catalog: ProductPerformance[]) {
  const series = Array.from({ length: days }, (_, i) => {
    const date = new Date(end);
    date.setUTCDate(date.getUTCDate() - (days - 1 - i));
    const views = 26 + ((i * 17 + 9) % 31) + Math.round(7 * Math.sin(i / 3));
    const clicks = Math.max(3, Math.round(views * (0.16 + (i % 4) * 0.015)));
    return { date: date.toISOString().slice(0, 10), views, clicks };
  });
  const pv = series.map((d, i) => ({ date: d.date, count: d.views * 2 + 21 + (i % 5) * 5 }));
  const views = series.reduce((n, d) => n + d.views, 0);
  const clicks = series.reduce((n, d) => n + d.clicks, 0);
  const pageViews = pv.reduce((n, d) => n + d.count, 0);
  const kpis: Kpis = {
    pageViews: { value: pageViews, delta: 18.6 },
    uniqueVisitors: { value: Math.round(pageViews * 0.64), delta: 12.4 },
    productViews: { value: views, delta: 22.1 },
    productClicks: { value: clicks, delta: 16.8 },
    ctr: { value: Math.round((clicks / views) * 1000) / 10, delta: 1.2 },
  };
  const products = catalog.slice(0, 8).map((p, i) => {
    const productViews = Math.max(12, Math.round(views * (0.24 - i * 0.019)));
    const productClicks = Math.round(productViews * (0.22 - i * 0.008));
    return { ...p, views: productViews, clicks: productClicks, ctr: Math.round(productClicks * 1000 / productViews) / 10 };
  });
  const byViews = products.map(p => ({ productId:p.productId, name:p.name, views:p.views }));
  const byClicks = [...products].sort((a,b) => b.clicks-a.clicks).map(p => ({ productId:p.productId, name:p.name, clicks:p.clicks }));
  const activity: ActivityItem[] = Array.from({ length: 10 }, (_, i) => ({
    id: `demo-${i}`,
    kind: i % 3 === 0 ? "product_click" : i % 3 === 1 ? "product_view" : "page_view",
    label: "Demo activity",
    detail: products[i % Math.max(products.length, 1)]?.name ?? "/products",
    at: new Date(end.getTime() - (i * 37 + 8) * 60_000),
  }));
  return {
    kpis, series, pv, activity, performance: products, byViews, byClicks,
    referrers: [
      { source:"Google", count:Math.round(pageViews*.3) },
      { source:"Direct", count:Math.round(pageViews*.24) },
      { source:"Baidu", count:Math.round(pageViews*.18) },
      { source:"LinkedIn", count:Math.round(pageViews*.1) },
    ],
    devices: [
      { device:"Desktop" as const, count:Math.round(pageViews*.56) },
      { device:"Mobile" as const, count:Math.round(pageViews*.44) },
    ],
    countries: [
      { country:"CN", count:Math.round(pageViews*.34) },
      { country:"US", count:Math.round(pageViews*.22) },
      { country:"DE", count:Math.round(pageViews*.12) },
      { country:"GB", count:Math.round(pageViews*.09) },
      { country:"FR", count:Math.round(pageViews*.06) },
    ],
    entryPages: [
      { path:"/", count:Math.round(pageViews*.42), name:null },
      { path:"/products", count:Math.round(pageViews*.32), name:null },
      { path:"/contact-us", count:Math.round(pageViews*.14), name:null },
    ],
    languages: [
      { lang:"en", count:Math.round(pageViews*.72) },
      { lang:"zh", count:Math.round(pageViews*.28) },
    ],
    funnel: {
      visits:Math.round(pageViews*.64), product:Math.round(pageViews*.38),
      started:Math.round(pageViews*.08), submitted:Math.round(pageViews*.034),
      submittedWithProduct:Math.round(pageViews*.027), submittedFromContact:Math.round(pageViews*.007),
    },
  };
}
