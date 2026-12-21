"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, Check, ChevronDown, ExternalLink, LoaderCircle, RefreshCw, Search, ShieldCheck, Unplug } from "lucide-react";
import { GoogleReportDashboard } from "@/components/analytics/google-report-dashboard";
import { useT } from "@/lib/i18n/provider";
import type { GoogleReport, ReportDays } from "@/lib/google-report-types";

type GoogleOptions = {
  properties: Array<{ id: string; name: string; account: string }>;
  sites: Array<{ siteUrl: string; permissionLevel: string }>;
  selectedPropertyId: string | null;
  selectedSiteUrl: string | null;
};
export function GoogleIntegration({ connected, email, canManage, initialError }: { connected: boolean; email?: string; canManage: boolean; initialError?: string }) {
  const { dict } = useT();
  const g = dict.google;
  const [options, setOptions] = useState<GoogleOptions | null>(null);
  const [report, setReport] = useState<GoogleReport | null>(null);
  const [days, setDays] = useState<ReportDays>(30);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportRevision, setReportRevision] = useState(0);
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
      if (!response.ok) throw new Error(data.error ?? g.errLoadProperties);
      setOptions(data);
      setProperty(data.selectedPropertyId ?? "");
      setManualProperty(Boolean(data.selectedPropertyId && !data.properties.some((item: { id: string }) => item.id === data.selectedPropertyId)));
      setSite(data.selectedSiteUrl ?? "");

    } catch (cause) {
      setError(cause instanceof Error ? cause.message : g.errRequestFailed);
    } finally {
      setBusy(false);
    }
  }, [connected, g.errLoadProperties, g.errRequestFailed]);

  useEffect(() => {
    const id = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

  const hasReport = Boolean(options?.selectedPropertyId || options?.selectedSiteUrl);

  useEffect(() => {
    if (!hasReport) return;
    const controller = new AbortController();
    const id = window.setTimeout(async () => {
      setReportBusy(true);
      setReportError("");
      try {
        const response = await fetch(`/api/google/report?days=${days}`, { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? g.errLoadReports);
        if (!controller.signal.aborted) setReport(data);
      } catch (cause) {
        if (!controller.signal.aborted) {
          setReport(null);
          setReportError(cause instanceof Error ? cause.message : g.errLoadReports);
        }
      } finally {
        if (!controller.signal.aborted) setReportBusy(false);
      }
    }, 0);
    return () => { window.clearTimeout(id); controller.abort(); };
  }, [hasReport, options, days, reportRevision, g.errLoadReports]);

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
      if (!response.ok) throw new Error(data.error ?? g.errSaveProperties);
      setSaved(true);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : g.errSaveSettings);
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!window.confirm(g.confirmDisconnect)) return;
    setBusy(true);
    const response = await fetch("/api/google/disconnect", { method: "POST" });
    if (response.ok) window.location.reload();
    else { setError(g.errDisconnectFailed); setBusy(false); }
  }

  if (!connected) return (
    <section className="cb-pane rounded-[24px] p-6 backdrop-blur-xl sm:p-8">
      <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cb-primary-soft)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[.14em] text-[var(--cb-primary-ink)]">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            {g.readOnlyBadge}
          </span>
          <h2 className="mt-4 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {g.connectHeading}
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
            {g.connectDesc}
          </p>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground/80">
            {g.connectScopes}
          </p>
          {error && <p role="alert" className="mt-4 text-sm text-[var(--cb-down)]">{error}</p>}
          {canManage ? (
            <a
              href="/api/google/connect"
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
            >
              {g.connectButton}
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          ) : (
            <p className="mt-6 text-sm text-muted-foreground">{g.ownerOnlyConnect}</p>
          )}
        </div>

        <div className="grid gap-3">
          <div className="flex items-start gap-3.5 rounded-2xl bg-[var(--cb-glass-2)] p-4 shadow-[inset_0_0_0_1px_var(--cb-line)]">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
              <BarChart3 className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">{g.ga4CardTitle}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {g.ga4CardDesc}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5 rounded-2xl bg-[var(--cb-glass-2)] p-4 shadow-[inset_0_0_0_1px_var(--cb-line)]">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
              <Search className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">{g.gscCardTitle}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {g.gscCardDesc}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );

  return <div className="space-y-6">
    {hasReport && <GoogleReportDashboard
      report={report?.days === days ? report : null}
      days={days}
      onDaysChange={setDays}
      loading={reportBusy}
      error={reportError}
      onRetry={() => setReportRevision((value) => value + 1)}
    />}
    <details className="cb-pane rounded-[24px] p-6 backdrop-blur-xl sm:p-8" open={!hasReport}>
      <summary className="cursor-pointer text-lg font-semibold tracking-tight">{g.settingsSummary}</summary>
      <div className="mt-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-[.16em] text-muted-foreground">{g.connectedAccountLabel}</p>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">{email}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{g.readOnlyAccess}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void load()} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--cb-glass-2)] px-4 text-sm font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--cb-line-2)] transition-colors hover:bg-[var(--cb-glass-3)] disabled:opacity-50"><RefreshCw className={`size-4 ${busy ? "animate-spin" : ""}`} /> {g.refresh}</button>
          {canManage && <button onClick={() => void disconnect()} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--cb-glass-2)] px-4 text-sm font-semibold text-muted-foreground shadow-[inset_0_0_0_1px_var(--cb-line-2)] transition-colors hover:bg-[var(--cb-glass-3)] hover:text-foreground disabled:opacity-50"><Unplug className="size-4" /> {g.disconnect}</button>}
        </div>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="grid min-w-0 content-start gap-1.5 text-xs font-semibold text-muted-foreground">
          <label htmlFor="ga4-property">{g.ga4PropertyLabel}</label>
          {manualProperty ? (
            <input
              id="ga4-property"
              inputMode="numeric"
              pattern="[0-9]{5,20}"
              placeholder={g.ga4PropertyPlaceholder}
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
              <option value="">{g.chooseGa4Property}</option>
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
          >{manualProperty ? g.chooseFromList : g.enterManually}</button>}
          {options && options.properties.length === 0 && <p className="font-normal leading-relaxed">
            {g.noGa4Properties.replace("{email}", email ?? "")}
          </p>}
        </div>
        <label className="grid min-w-0 content-start gap-1.5 text-xs font-semibold text-muted-foreground">
          <span>{g.gscPropertyLabel}</span>
          <div className="relative w-full min-w-0">
            <select
              value={site}
              onChange={(event) => { setSite(event.target.value); setSaved(false); }}
              disabled={!canManage || busy}
              className="h-10 w-full min-w-0 cursor-pointer appearance-none truncate rounded-full bg-[var(--cb-glass-2)] pl-4 pr-10 text-sm font-normal text-foreground shadow-[inset_0_0_0_1px_var(--cb-line-2)] outline-none transition-shadow focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">{g.chooseGscProperty}</option>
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
      {options && options.sites.length === 0 && <p className="mt-4 text-sm text-muted-foreground">{g.noGscProperties.replace("{email}", email ?? "")}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {canManage && <button onClick={() => void save()} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50">{busy ? <LoaderCircle className="size-4 animate-spin" /> : saved ? <Check className="size-4" /> : null}{saved ? g.saved : g.saveProperties}</button>}
        {error && <p role="alert" className="text-sm text-[var(--cb-down)]">{error}</p>}
      </div>
      </div>
    </details>
  </div>;
}
