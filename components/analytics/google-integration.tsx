"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Check, ChevronDown, ExternalLink, LoaderCircle, RefreshCw, Search, ShieldCheck, Unplug } from "lucide-react";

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
  const [manualProperty, setManualProperty] = useState(false);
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
      setManualProperty(Boolean(data.selectedPropertyId && !data.properties.some((item: { id: string }) => item.id === data.selectedPropertyId)));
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

  useEffect(() => {
    const id = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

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
    <section className="cb-pane rounded-[24px] p-6 backdrop-blur-xl sm:p-8">
      <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cb-primary-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[.14em] text-[var(--cb-primary-ink)]">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Read-only connection
          </span>
          <h2 className="mt-4 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Search visibility and site traffic, together.
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Connect KomiBright’s Google account to bring GA4 traffic and Search Console performance into this dashboard. Access stays strictly read-only.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground/80">
            Requested scopes: Analytics reports, Search Console reports, and Google account email for connection status.
          </p>
          {error && <p role="alert" className="mt-4 text-sm text-[var(--cb-down)]">{error}</p>}
          {canManage ? (
            <a
              href="/api/google/connect"
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
            >
              Connect Google
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          ) : (
            <p className="mt-6 text-sm text-muted-foreground">Workspace owner must connect this account.</p>
          )}
        </div>

        <div className="grid gap-3">
          <div className="flex items-start gap-3.5 rounded-2xl bg-[var(--cb-glass-2)] p-4 shadow-[inset_0_0_0_1px_var(--cb-line)]">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
              <BarChart3 className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">Google Analytics (GA4)</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                30-day active users, sessions, and page views pulled directly from your property.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5 rounded-2xl bg-[var(--cb-glass-2)] p-4 shadow-[inset_0_0_0_1px_var(--cb-line)]">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
              <Search className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">Google Search Console</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                Clicks, impressions, CTR, average rank, and top organic search queries.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );

  return <div className="space-y-6">
    <section className="cb-pane rounded-[24px] p-6 backdrop-blur-xl sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-[.16em] text-muted-foreground">Connected Google account</p>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">{email}</h2>
          <p className="mt-1 text-sm text-muted-foreground">Read-only reporting access</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void load()} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--cb-glass-2)] px-4 text-sm font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--cb-line-2)] transition-colors hover:bg-[var(--cb-glass-3)] disabled:opacity-50"><RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} /> Refresh</button>
          {canManage && <button onClick={() => void disconnect()} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--cb-glass-2)] px-4 text-sm font-semibold text-muted-foreground shadow-[inset_0_0_0_1px_var(--cb-line-2)] transition-colors hover:bg-[var(--cb-glass-3)] hover:text-foreground disabled:opacity-50"><Unplug className="size-4" /> Disconnect</button>}
        </div>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="grid min-w-0 content-start gap-1.5 text-xs font-semibold text-muted-foreground">
          <label htmlFor="ga4-property">GA4 property</label>
          {manualProperty ? (
            <input
              id="ga4-property"
              inputMode="numeric"
              pattern="[0-9]{5,20}"
              placeholder="Numeric GA4 property ID"
              value={property}
              onChange={(event) => { setProperty(event.target.value.replace(/\D/g, "").slice(0, 20)); setSaved(false); }}
              disabled={!canManage || busy}
              className="h-10 w-full rounded-full bg-[var(--cb-glass-2)] px-4 text-sm font-normal text-foreground shadow-[inset_0_0_0_1px_var(--cb-line-2)] outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
            />
          ) : <div className="relative w-full min-w-0">
            <select
              id="ga4-property"
              value={property}
              onChange={(event) => { setProperty(event.target.value); setSaved(false); }}
              disabled={!canManage || busy}
              className="h-10 w-full min-w-0 cursor-pointer appearance-none truncate rounded-full bg-[var(--cb-glass-2)] pl-4 pr-10 text-sm font-normal text-foreground shadow-[inset_0_0_0_1px_var(--cb-line-2)] outline-none transition-shadow focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">Choose GA4 property</option>
              {(options?.properties ?? []).map((item) => <option key={item.id} value={item.id}>{item.name} · {item.account}</option>)}
            </select>
            <ChevronDown
              size={15}
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
          </div>}
          {canManage && <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (manualProperty && !options?.properties.some((item) => item.id === property)) setProperty("");
              setManualProperty(!manualProperty);
              setSaved(false);
            }}
            className="w-fit text-left font-medium text-[var(--cb-primary-ink)] underline underline-offset-2 disabled:opacity-50"
          >{manualProperty ? "Choose from list" : "Enter property ID manually"}</button>}
          {options && options.properties.length === 0 && <p className="font-normal leading-relaxed">
            No GA4 properties returned for {email}. Check that this account has access in Google Analytics. Find the numeric ID in Analytics → Admin → Property settings.
          </p>}
        </div>
        <label className="grid min-w-0 content-start gap-1.5 text-xs font-semibold text-muted-foreground">
          <span>Search Console property</span>
          <div className="relative w-full min-w-0">
            <select
              value={site}
              onChange={(event) => setSite(event.target.value)}
              disabled={!canManage || busy}
              className="h-10 w-full min-w-0 cursor-pointer appearance-none truncate rounded-full bg-[var(--cb-glass-2)] pl-4 pr-10 text-sm font-normal text-foreground shadow-[inset_0_0_0_1px_var(--cb-line-2)] outline-none transition-shadow focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">Choose Search Console property</option>
              {(options?.sites ?? []).map((item) => <option key={item.siteUrl} value={item.siteUrl}>{item.siteUrl}</option>)}
            </select>
            <ChevronDown
              size={15}
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
          </div>
        </label>
      </div>
      {options && options.sites.length === 0 && <p className="mt-4 text-sm text-muted-foreground">No Search Console properties returned for {email}. Check this account&apos;s Search Console access, then refresh.</p>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {canManage && <button onClick={() => void save()} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50">{busy ? <LoaderCircle className="size-4 animate-spin" /> : saved ? <Check className="size-4" /> : null}{saved ? "Saved" : "Save properties"}</button>}
        {error && <p role="alert" className="text-sm text-[var(--cb-down)]">{error}</p>}
      </div>
    </section>

    {report && <>
      {report.ga4 && <section className="cb-pane rounded-[24px] p-6 sm:p-8">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[.16em] text-muted-foreground">Google Analytics · Last 30 days</p>
        <div className="grid gap-4 sm:grid-cols-3">
          {[['Active users', report.ga4.activeUsers], ['Sessions', report.ga4.sessions], ['Page views', report.ga4.pageViews]].map(([label, value]) => <div key={String(label)} className="rounded-2xl bg-[var(--cb-glass-2)] p-4 shadow-[inset_0_0_0_1px_var(--cb-line)]"><p className="text-xs font-medium text-muted-foreground">{label}</p><p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">{number.format(Number(value))}</p></div>)}
        </div>
      </section>}
      {report.searchConsole && <section className="cb-pane rounded-[24px] p-6 backdrop-blur-xl sm:p-8">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[.16em] text-muted-foreground">Google Search · Last 30 days</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[["Clicks", number.format(report.searchConsole.clicks)], ["Impressions", number.format(report.searchConsole.impressions)], ["Click-through rate", percent.format(report.searchConsole.ctr)], ["Average position", report.searchConsole.averagePosition ? report.searchConsole.averagePosition.toFixed(1) : "—"]].map(([label, value]) => <div key={label} className="rounded-2xl bg-[var(--cb-glass-2)] p-4 shadow-[inset_0_0_0_1px_var(--cb-line)]"><p className="text-xs font-medium text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{value}</p></div>)}
        </div>
        {report.searchConsole.topQueries.length > 0 && <div className="mt-7"><h3 className="mb-3 text-sm font-semibold">Top search queries</h3><div className="divide-y divide-[var(--cb-line)]">{report.searchConsole.topQueries.map((item) => <div key={item.query} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0 truncate font-medium">{item.query}</span><span className="shrink-0 tabular-nums text-muted-foreground">{number.format(item.clicks)} clicks</span></div>)}</div></div>}
      </section>}
    </>}
  </div>;
}
