"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ExternalLink, LoaderCircle, RefreshCw, Unplug } from "lucide-react";

type GoogleOptions = {
  properties: Array<{ id: string; name: string; account: string }>;
  sites: Array<{ siteUrl: string; permissionLevel: string }>;
  selectedPropertyId: string | null;
  selectedSiteUrl: string | null;
};
type GoogleReport = {
  ga4: null | { activeUsers: number; sessions: number; pageViews: number };
  searchConsole: null | { clicks: number; impressions: number; ctr: number; averagePosition: number; topQueries: Array<{ query: string; clicks: number; impressions: number }> };
};

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });

export function GoogleIntegration({ connected, email, canManage, initialError }: { connected: boolean; email?: string; canManage: boolean; initialError?: string }) {
  const [options, setOptions] = useState<GoogleOptions | null>(null);
  const [report, setReport] = useState<GoogleReport | null>(null);
  const [property, setProperty] = useState("");
  const [site, setSite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError ?? "");
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    if (!connected) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/google/properties", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not load Google properties");
      setOptions(data);
      setProperty(data.selectedPropertyId ?? "");
      setSite(data.selectedSiteUrl ?? "");
      if (data.selectedPropertyId || data.selectedSiteUrl) {
        const reportResponse = await fetch("/api/google/report?days=30", { cache: "no-store" });
        const reportData = await reportResponse.json();
        if (!reportResponse.ok) throw new Error(reportData.error ?? "Could not load Google reports");
        setReport(reportData);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Google request failed");
    } finally {
      setBusy(false);
    }
  }, [connected]);

  useEffect(() => { void load(); }, [load]);

  async function save() {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/google/settings", {
        method: "PATCH", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ga4PropertyId: property, searchConsoleSiteUrl: site }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save selected properties");
      setSaved(true);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save settings");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!window.confirm("Disconnect Google Analytics and Search Console from KomiBright dashboard?")) return;
    setBusy(true);
    const response = await fetch("/api/google/disconnect", { method: "POST" });
    if (response.ok) window.location.reload();
    else { setError("Disconnect failed. Try again."); setBusy(false); }
  }

  if (!connected) return (
    <section className="rounded-3xl bg-white/65 p-6 shadow-[0_18px_60px_-38px_rgba(32,52,112,.32)] backdrop-blur-xl sm:p-9">
      <div className="max-w-2xl">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[.18em] text-muted-foreground">Read-only connection</p>
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Search visibility and site traffic, together.</h2>
        <p className="mt-3 max-w-xl leading-7 text-muted-foreground">Connect KomiBright’s Google account to bring GA4 traffic and Search Console performance into this dashboard. Dashboard access stays read-only.</p>
        <p className="mt-4 text-xs leading-5 text-muted-foreground">Requested Google access: Analytics reports, Search Console reports, and Google account email for connection status.</p>
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
        {canManage ? <a href="/api/google/connect" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-105">Connect Google <ExternalLink className="size-4" /></a> : <p className="mt-6 text-sm text-muted-foreground">Workspace owner must connect this account.</p>}
      </div>
    </section>
  );

  return <div className="space-y-7">
    <section className="rounded-3xl bg-white/65 p-6 shadow-[0_18px_60px_-38px_rgba(32,52,112,.32)] backdrop-blur-xl sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[.18em] text-muted-foreground">Connected Google account</p>
          <h2 className="text-xl font-semibold tracking-tight">{email}</h2>
          <p className="mt-1 text-sm text-muted-foreground">Read-only reporting access</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void load()} disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white/80 px-4 text-sm font-medium shadow-sm disabled:opacity-50"><RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} /> Refresh</button>
          {canManage && <button onClick={() => void disconnect()} disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white/80 px-4 text-sm font-medium text-muted-foreground shadow-sm disabled:opacity-50"><Unplug className="size-4" /> Disconnect</button>}
        </div>
      </div>
      <div className="mt-7 grid gap-4 md:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium">GA4 property
          <select value={property} onChange={(event) => setProperty(event.target.value)} disabled={!canManage || busy} className="h-11 rounded-xl bg-white/90 px-3 shadow-inner outline-none focus:ring-2 focus:ring-primary/30">
            <option value="">Choose GA4 property</option>
            {(options?.properties ?? []).map((item) => <option key={item.id} value={item.id}>{item.name} · {item.account}</option>)}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-medium">Search Console property
          <select value={site} onChange={(event) => setSite(event.target.value)} disabled={!canManage || busy} className="h-11 rounded-xl bg-white/90 px-3 shadow-inner outline-none focus:ring-2 focus:ring-primary/30">
            <option value="">Choose Search Console property</option>
            {(options?.sites ?? []).map((item) => <option key={item.siteUrl} value={item.siteUrl}>{item.siteUrl}</option>)}
          </select>
        </label>
      </div>
      {options && options.properties.length === 0 && options.sites.length === 0 && <p className="mt-4 text-sm text-muted-foreground">No properties are shared with {email}. Share KomiBright GA4 and Search Console properties with this Google account, then refresh.</p>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {canManage && <button onClick={() => void save()} disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{busy ? <LoaderCircle className="size-4 animate-spin" /> : saved ? <Check className="size-4" /> : null}{saved ? "Saved" : "Save properties"}</button>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </section>

    {report && <>
      {report.ga4 && <section>
        <p className="mb-4 text-xs font-semibold uppercase tracking-[.18em] text-muted-foreground">Google Analytics · Last 30 days</p>
        <div className="grid gap-5 sm:grid-cols-3">
          {[['Active users', report.ga4.activeUsers], ['Sessions', report.ga4.sessions], ['Page views', report.ga4.pageViews]].map(([label, value]) => <div key={String(label)} className="py-3"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">{number.format(Number(value))}</p></div>)}
        </div>
      </section>}
      {report.searchConsole && <section className="rounded-3xl bg-white/65 p-6 shadow-[0_18px_60px_-38px_rgba(32,52,112,.32)] backdrop-blur-xl sm:p-8">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[.18em] text-muted-foreground">Google Search · Last 30 days</p>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[["Clicks", number.format(report.searchConsole.clicks)], ["Impressions", number.format(report.searchConsole.impressions)], ["Click-through rate", percent.format(report.searchConsole.ctr)], ["Average position", report.searchConsole.averagePosition ? report.searchConsole.averagePosition.toFixed(1) : "—"]].map(([label, value]) => <div key={label}><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{value}</p></div>)}
        </div>
        {report.searchConsole.topQueries.length > 0 && <div className="mt-8"><h3 className="mb-3 text-sm font-semibold">Top search queries</h3><div className="divide-y divide-slate-200/60">{report.searchConsole.topQueries.map((item) => <div key={item.query} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0 truncate font-medium">{item.query}</span><span className="shrink-0 tabular-nums text-muted-foreground">{number.format(item.clicks)} clicks</span></div>)}</div></div>}
      </section>}
    </>}
  </div>;
}
