import type { Kpis } from "@/lib/analytics";

type DayPoint = { date: string; views: number; clicks: number };
type RankedItem = { name: string; count: number; meta?: string };
type BreakdownItem = { label: string; count: number };

export type ReportData = {
  tenantName: string;
  tenantSlug: string;
  siteUrl: string | null;
  days: number;
  generatedAt: Date;
  kpis: Kpis;
  uniqueVisitors: number;
  enquiriesTotal: number;
  enquiriesOpen: number;
  enquiriesWon: number;
  series: DayPoint[];
  topByViews: RankedItem[];
  topByClicks: RankedItem[];
  countries: BreakdownItem[];
  referrers: BreakdownItem[];
  devices: BreakdownItem[];
  downloadHref: string;
};

const PALETTES: Record<
  string,
  {
    bg: string;
    ink: string;
    primary: string;
    accent: string;
    soft: string;
    tiles: [string, string, string, string];
    tileInks: [string, string, string, string];
  }
> = {
  komibright: {
    bg: "#f2f6fb",
    ink: "#0b1736",
    primary: "#010048",
    accent: "#2d7ec9",
    soft: "#dbeafc",
    tiles: ["#010048", "#d8ecfc", "#d4f2ed", "#e3e6fc"],
    tileInks: ["#ffffff", "#0b2447", "#0b3b36", "#1c1f5c"],
  },
  kawada: {
    bg: "#f8f4fb",
    ink: "#231233",
    primary: "#4e2a78",
    accent: "#c8358a",
    soft: "#efe3fa",
    tiles: ["#4e2a78", "#f7dfee", "#f9edd4", "#e9defa"],
    tileInks: ["#ffffff", "#5a143d", "#5c3f08", "#351754"],
  },
  default: {
    bg: "#f4f5f6",
    ink: "#14202a",
    primary: "#14202a",
    accent: "#2a6f9a",
    soft: "#e2edf5",
    tiles: ["#14202a", "#d6e9f7", "#d5efe5", "#f6e7c8"],
    tileInks: ["#ffffff", "#14202a", "#14202a", "#14202a"],
  },
};

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtNum(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

function fmtDelta(delta: number | null, isDarkTile = false): string {
  if (delta === null || Number.isNaN(delta)) {
    return `<span class="delta neutral${isDarkTile ? " on-dark" : ""}">vs prior period</span>`;
  }
  const pct = Math.round(delta * 1000) / 10;
  const up = pct >= 0;
  const sign = up ? "+" : "";
  const cls = up ? "up" : "down";
  return `<span class="delta ${cls}${isDarkTile ? " on-dark" : ""}">${sign}${pct.toFixed(1)}% vs prior</span>`;
}

function renderTrendSvg(series: DayPoint[], primary: string, accent: string): string {
  const W = 760;
  const H = 210;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  if (series.length === 0) {
    return `<div class="empty">No traffic recorded in this period.</div>`;
  }

  const maxVal = Math.max(
    4,
    ...series.map((p) => Math.max(p.views, p.clicks)),
  );
  const stepX = series.length > 1 ? plotW / (series.length - 1) : 0;
  const yOf = (v: number) => padT + plotH - (v / maxVal) * plotH;
  const xOf = (i: number) => (series.length > 1 ? padL + i * stepX : padL + plotW / 2);

  const viewsPts = series.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.views).toFixed(1)}`);
  const clicksPts = series.map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.clicks).toFixed(1)}`);

  const viewsLine = `M ${viewsPts.join(" L ")}`;
  const viewsArea = `${viewsLine} L ${xOf(series.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L ${xOf(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
  const clicksLine = `M ${clicksPts.join(" L ")}`;

  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map((ratio) => {
      const y = (padT + plotH * (1 - ratio)).toFixed(1);
      const val = fmtNum(maxVal * ratio);
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3 4" />
        <text x="${padL - 8}" y="${Number(y) + 4}" text-anchor="end" font-size="10.5" fill="#64748b">${val}</text>`;
    })
    .join("");

  const labelStep = Math.max(1, Math.ceil(series.length / 7));
  const xLabels = series
    .map((p, i) => {
      if (i !== 0 && i !== series.length - 1 && i % labelStep !== 0) return "";
      const shortDate = p.date.slice(5);
      return `<text x="${xOf(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10.5" fill="#64748b">${esc(shortDate)}</text>`;
    })
    .join("");

  return `
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="auto" role="img" aria-label="Daily product views and clicks">
      <defs>
        <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.28" />
          <stop offset="100%" stop-color="${accent}" stop-opacity="0.02" />
        </linearGradient>
      </defs>
      ${gridLines}
      <path d="${viewsArea}" fill="url(#viewsGrad)" />
      <path d="${viewsLine}" fill="none" stroke="${accent}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${clicksLine}" fill="none" stroke="${primary}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="5 3" />
      ${xLabels}
    </svg>
  `;
}

function renderBarList(items: { label: string; count: number; meta?: string }[], barColor: string): string {
  if (items.length === 0) {
    return `<div class="empty">No data recorded yet for this period.</div>`;
  }
  const max = Math.max(1, ...items.map((i) => i.count));
  const total = items.reduce((s, i) => s + i.count, 0);
  return `<div class="bars">${items
    .map((item) => {
      const pct = Math.max(3, Math.round((item.count / max) * 100));
      const share = total > 0 ? Math.round((item.count / total) * 100) : 0;
      return `
        <div class="bar-row">
          <div class="bar-top">
            <span class="bar-label">${esc(item.label)}${item.meta ? ` <span class="bar-meta">${esc(item.meta)}</span>` : ""}</span>
            <span class="bar-val">${fmtNum(item.count)} <span class="bar-share">${share}%</span></span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${barColor}"></div></div>
        </div>
      `;
    })
    .join("")}</div>`;
}

export function renderAnalyticsReportHtml(data: ReportData): string {
  const pal = PALETTES[data.tenantSlug] ?? PALETTES.default;
  const endDate = data.generatedAt;
  const startDate = new Date(endDate.getTime() - data.days * 86_400_000);
  const dateFmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const rangeLabel = `${dateFmt.format(startDate)} – ${dateFmt.format(endDate)}`;
  const generatedLabel = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(endDate);

  const ctrValue = `${(data.kpis.ctr.value * 100).toFixed(1)}%`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(data.tenantName)} · Analytics Report (${data.days}d)</title>
  <style>
    :root {
      --bg: ${pal.bg};
      --ink: ${pal.ink};
      --primary: ${pal.primary};
      --accent: ${pal.accent};
      --soft: ${pal.soft};
      --muted: #526071;
      --border: rgba(15, 23, 42, 0.09);
      --card: rgba(255, 255, 255, 0.88);
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, "Helvetica Neue", Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
      font-variant-numeric: tabular-nums;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 24px;
      background: rgba(255, 255, 255, 0.86);
      backdrop-filter: blur(14px);
      border-bottom: 1px solid var(--border);
    }
    .toolbar-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 13px;
      font-weight: 600;
      color: var(--muted);
    }
    .toolbar-dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      background: var(--accent);
    }
    .toolbar-actions {
      display: flex;
      gap: 8px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 36px;
      padding: 0 16px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: #fff;
      color: var(--ink);
      font-size: 13px;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
    }
    .btn-primary {
      background: var(--primary);
      border-color: var(--primary);
      color: #fff;
    }
    .page {
      max-width: 980px;
      margin: 28px auto 56px;
      padding: 0 24px;
    }
    .hero {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
      padding: 28px 32px;
      border-radius: 24px;
      background: linear-gradient(135deg, var(--primary) 0%, var(--accent) 160%);
      color: #fff;
      box-shadow: 0 22px 48px -28px rgba(15, 23, 42, 0.35);
    }
    .eyebrow {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      opacity: 0.78;
      margin: 0 0 8px;
    }
    .hero h1 {
      margin: 0;
      font-size: 32px;
      line-height: 1.08;
      letter-spacing: -0.03em;
    }
    .hero-sub {
      margin: 8px 0 0;
      font-size: 14px;
      opacity: 0.85;
    }
    .hero-meta {
      text-align: right;
      font-size: 12.5px;
      opacity: 0.85;
      line-height: 1.6;
    }
    .kpis {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
      margin-top: 20px;
    }
    .kpi {
      border-radius: 20px;
      padding: 20px 22px;
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.45), 0 12px 30px -24px rgba(15, 23, 42, 0.25);
    }
    .kpi-label {
      font-size: 12px;
      font-weight: 600;
      opacity: 0.76;
      margin: 0 0 10px;
    }
    .kpi-val {
      font-size: 30px;
      font-weight: 700;
      letter-spacing: -0.03em;
      line-height: 1.05;
      margin: 0 0 10px;
    }
    .delta {
      display: inline-block;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
    }
    .delta.up { background: rgba(16, 185, 129, 0.16); color: #047857; }
    .delta.down { background: rgba(239, 68, 68, 0.14); color: #b91c1c; }
    .delta.neutral { background: rgba(15, 23, 42, 0.08); color: var(--muted); }
    .delta.on-dark.up { background: rgba(110, 231, 183, 0.2); color: #a7f3d0; }
    .delta.on-dark.down { background: rgba(252, 165, 165, 0.22); color: #fecaca; }
    .delta.on-dark.neutral { background: rgba(255, 255, 255, 0.16); color: rgba(255, 255, 255, 0.85); }
    .strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin-top: 14px;
    }
    .strip-item {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 14px 18px;
    }
    .strip-item span {
      display: block;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--muted);
    }
    .strip-item strong {
      display: block;
      margin-top: 4px;
      font-size: 20px;
      letter-spacing: -0.02em;
    }
    .card {
      margin-top: 18px;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 22px;
      padding: 22px 24px;
      box-shadow: 0 18px 40px -30px rgba(15, 23, 42, 0.2);
      break-inside: avoid;
    }
    .card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
    }
    .card h2 {
      margin: 0;
      font-size: 15.5px;
      font-weight: 700;
      letter-spacing: -0.01em;
    }
    .legend {
      display: flex;
      align-items: center;
      gap: 14px;
      font-size: 12px;
      color: var(--muted);
    }
    .legend i {
      display: inline-block;
      width: 10px;
      height: 10px;
      border-radius: 3px;
      margin-right: 5px;
      vertical-align: -1px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
    .grid-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }
    .bars { display: grid; gap: 11px; }
    .bar-top {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      font-size: 13px;
      margin-bottom: 5px;
    }
    .bar-label {
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .bar-meta {
      font-weight: 400;
      font-size: 11.5px;
      color: var(--muted);
    }
    .bar-val {
      flex: none;
      font-weight: 700;
      font-size: 12.5px;
    }
    .bar-share {
      font-weight: 500;
      font-size: 11px;
      color: var(--muted);
      margin-left: 4px;
    }
    .bar-track {
      height: 7px;
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.07);
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      border-radius: 999px;
    }
    .empty {
      padding: 24px 0;
      text-align: center;
      font-size: 13px;
      color: var(--muted);
    }
    .footer {
      margin-top: 28px;
      padding-top: 16px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      font-size: 11.5px;
      color: var(--muted);
    }
    @media (max-width: 760px) {
      .kpis, .strip, .grid-2, .grid-3 { grid-template-columns: 1fr; }
      .hero-meta { text-align: left; }
    }
    @media print {
      .toolbar { display: none !important; }
      body { background: #fff; }
      .page { margin: 0 auto; padding: 0; max-width: 100%; }
      .card { box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div class="toolbar-brand">
      <span class="toolbar-dot"></span>
      <span>${esc(data.tenantName)} · Executive Report (${data.days} days)</span>
    </div>
    <div class="toolbar-actions">
      <a class="btn" href="${esc(data.downloadHref)}">Download HTML</a>
      <button type="button" class="btn btn-primary" onclick="window.print()">Print / Save as PDF</button>
    </div>
  </div>

  <main class="page">
    <header class="hero">
      <div>
        <p class="eyebrow">STEEZ Dashboard · Performance Report</p>
        <h1>${esc(data.tenantName)}</h1>
        <p class="hero-sub">Last ${data.days} days · ${esc(rangeLabel)}${data.siteUrl ? ` · ${esc(data.siteUrl.replace(/^https?:\/\//, ""))}` : ""}</p>
      </div>
      <div class="hero-meta">
        <div>Generated ${esc(generatedLabel)}</div>
        <div>${fmtNum(data.uniqueVisitors)} unique visitors</div>
      </div>
    </header>

    <section class="kpis" aria-label="Key figures">
      <div class="kpi" style="background:${pal.tiles[0]};color:${pal.tileInks[0]}">
        <p class="kpi-label">Page views</p>
        <p class="kpi-val">${fmtNum(data.kpis.pageViews.value)}</p>
        ${fmtDelta(data.kpis.pageViews.delta, true)}
      </div>
      <div class="kpi" style="background:${pal.tiles[1]};color:${pal.tileInks[1]}">
        <p class="kpi-label">Product views</p>
        <p class="kpi-val">${fmtNum(data.kpis.productViews.value)}</p>
        ${fmtDelta(data.kpis.productViews.delta)}
      </div>
      <div class="kpi" style="background:${pal.tiles[2]};color:${pal.tileInks[2]}">
        <p class="kpi-label">Product clicks</p>
        <p class="kpi-val">${fmtNum(data.kpis.productClicks.value)}</p>
        ${fmtDelta(data.kpis.productClicks.delta)}
      </div>
      <div class="kpi" style="background:${pal.tiles[3]};color:${pal.tileInks[3]}">
        <p class="kpi-label">Click-through rate</p>
        <p class="kpi-val">${ctrValue}</p>
        ${fmtDelta(data.kpis.ctr.delta)}
      </div>
    </section>

    <section class="strip" aria-label="Enquiries summary">
      <div class="strip-item"><span>Unique visitors</span><strong>${fmtNum(data.uniqueVisitors)}</strong></div>
      <div class="strip-item"><span>Total enquiries (${data.days}d)</span><strong>${fmtNum(data.enquiriesTotal)}</strong></div>
      <div class="strip-item"><span>Open enquiries</span><strong>${fmtNum(data.enquiriesOpen)}</strong></div>
      <div class="strip-item"><span>Won deals</span><strong>${fmtNum(data.enquiriesWon)}</strong></div>
    </section>

    <section class="card">
      <div class="card-head">
        <h2>Product views vs clicks</h2>
        <div class="legend">
          <span><i style="background:${pal.accent}"></i>Views</span>
          <span><i style="background:${pal.primary}"></i>Clicks</span>
        </div>
      </div>
      ${renderTrendSvg(data.series, pal.primary, pal.accent)}
    </section>

    <div class="grid-2">
      <section class="card">
        <div class="card-head"><h2>Top products by views</h2></div>
        ${renderBarList(data.topByViews.map((p) => ({ label: p.name, count: p.count, meta: p.meta })), pal.accent)}
      </section>
      <section class="card">
        <div class="card-head"><h2>Top products by clicks</h2></div>
        ${renderBarList(data.topByClicks.map((p) => ({ label: p.name, count: p.count, meta: p.meta })), pal.primary)}
      </section>
    </div>

    <div class="grid-3">
      <section class="card">
        <div class="card-head"><h2>Top countries</h2></div>
        ${renderBarList(data.countries, pal.accent)}
      </section>
      <section class="card">
        <div class="card-head"><h2>Top referrers</h2></div>
        ${renderBarList(data.referrers, pal.primary)}
      </section>
      <section class="card">
        <div class="card-head"><h2>Devices</h2></div>
        ${renderBarList(data.devices, pal.accent)}
      </section>
    </div>

    <footer class="footer">
      <span>${esc(data.tenantName)} · Confidential Workspace Report</span>
      <span>Prepared by STEEZ Dashboard · ${esc(rangeLabel)}</span>
    </footer>
  </main>
</body>
</html>`;
}
