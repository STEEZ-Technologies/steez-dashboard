import Link from "next/link";
import { Search, X } from "lucide-react";
import { EnquiryFilterFields } from "@/components/leads/enquiry-filters";
import { EnquiryStatusPills } from "@/components/leads/enquiry-status-pills";
import { enquiryHref, LEAD_STATUSES, type parseEnquiryQuery } from "@/lib/enquiry-query";
import { ENQUIRY_FIELDS } from "@/lib/kawada-enquiry-options";
import { enquiryLabel } from "@/lib/kawada-enquiry-labels";
import type { Dictionary, Locale } from "@/lib/i18n";

export function EnquiryInboxFilters({ query, isKawada, dict, locale }: {
  query: ReturnType<typeof parseEnquiryQuery>;
  isKawada: boolean;
  dict: Dictionary;
  locale: Locale;
}) {
  const t = dict.leads;
  const a = dict.enquiryAnalytics;
  const { parameters, period, report, source, country, segment, unattributed } = query;
  const editable = new Set(["q", "status", ...ENQUIRY_FIELDS]);
  const statusLabels = [t.statusNew, t.statusContacted, t.statusQuoted, t.statusWon, t.statusLost, t.statusArchived];
  const clear = (...keys: string[]) => enquiryHref(
    Object.fromEntries(Object.entries(parameters).filter(([key]) => !keys.includes(key))),
  );
  const chips: { label: string; href: string }[] = [];
  if (report && period) {
    const window = new Intl.DateTimeFormat(locale, {
      dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
    }).formatRange(period.start, period.end);
    chips.push({
      label: `${report === "won" ? t.wonInPeriod : t.receivedInPeriod} · ${window} UTC`,
      href: clear("report", "from", "to", "country", "source", "unknownSource", "segmentField", "segmentValue", "segmentEmpty", "segmentMissing", "unattributed",
        ...(report === "market" && query.status === "WON" ? ["status"] : [])),
    });
  }
  if (country) chips.push({ label: `${a.ipCountry} · ${country}`, href: clear("country") });
  if (source) chips.push({ label: `${a.source} · ${source.value ?? a.unknownSource}`, href: clear("source", "unknownSource") });
  if (segment) {
    const label = segment.value ? enquiryLabel(segment.field, segment.value, dict, locale) : a.unknown;
    chips.push({ label: `${a.fields[segment.field]} · ${label}`, href: clear("segmentField", "segmentValue", "segmentEmpty", "segmentMissing") });
  }
  if (unattributed) chips.push({ label: a.unattributed, href: clear("unattributed") });

  const statusItems = [
    { id: "ALL", label: t.allStatus },
    ...LEAD_STATUSES.map((status, index) => ({ id: status, label: statusLabels[index] })),
  ];
  const statusHrefs: Record<string, string> = {
    ALL: enquiryHref({ ...parameters, status: "", page: "" }),
  };
  for (const status of LEAD_STATUSES) {
    statusHrefs[status] = enquiryHref({ ...parameters, status, page: "" });
  }
  const activeStatus = query.status ?? "ALL";

  return (
    <div className="mb-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <EnquiryStatusPills
          items={statusItems}
          current={activeStatus}
          hrefs={statusHrefs}
          label={t.colStatus}
        />

        <form
          key={JSON.stringify(parameters)}
          action="/leads"
          method="get"
          className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-[340px]"
        >
          {Object.entries(parameters)
            .filter(([key]) => !editable.has(key) || key === "status")
            .map(([key, value]) => (
              <input type="hidden" key={key} name={key} value={value} />
            ))}
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">{t.searchLabel}</span>
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              defaultValue={query.q}
              maxLength={200}
              placeholder={t.searchLabel}
              className="h-9 w-full rounded-full bg-[var(--cb-glass-2)] pl-9 pr-3.5 text-sm shadow-[inset_0_0_0_1px_var(--cb-line-2)] backdrop-blur-md placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </label>
          {Object.keys(parameters).length > 0 && (
            <Link
              href="/leads"
              className="inline-flex h-9 items-center rounded-full bg-[var(--cb-well)] px-3 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
            >
              {a.clear}
            </Link>
          )}
        </form>
      </div>

      {isKawada && (
        <form
          key={`kawada-${JSON.stringify(parameters)}`}
          action="/leads"
          method="get"
          className="cb-pane space-y-3 p-4"
        >
          {Object.entries(parameters)
            .filter(([key]) => !ENQUIRY_FIELDS.includes(key as (typeof ENQUIRY_FIELDS)[number]))
            .map(([key, value]) => (
              <input type="hidden" key={key} name={key} value={value} />
            ))}
          <EnquiryFilterFields filters={query.filters} dict={dict} locale={locale} />
          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              {a.apply}
            </button>
          </div>
        </form>
      )}

      {chips.length > 0 && (
        <ul className="flex flex-wrap items-center gap-2 text-xs">
          {chips.map(({ label, href }) => (
            <li key={label}>
              <Link
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cb-primary-soft)] px-3 py-1 font-semibold text-[var(--cb-primary-ink)] transition-opacity hover:opacity-85"
                href={href}
                aria-label={`${t.removeFilter} ${label}`}
              >
                {label}
                <X size={12} aria-hidden="true" />
              </Link>
            </li>
          ))}
          <li className="text-muted-foreground">
            {report === "kawada" ? t.archivedIncluded : t.archivedExcluded}
          </li>
        </ul>
      )}
    </div>
  );
}
