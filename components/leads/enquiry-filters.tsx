import { ChevronDown } from "lucide-react";
import { ENQUIRY_FIELDS, ENQUIRY_OPTIONS, type EnquiryFilters } from "@/lib/kawada-enquiry-options";
import { enquiryLabel } from "@/lib/kawada-enquiry-labels";
import type { Dictionary, Locale } from "@/lib/i18n";

export function EnquiryFiltersForm({
  action, filters, range, dict, locale,
}: {
  action: "/" | "/leads";
  filters: EnquiryFilters;
  range?: string;
  dict: Dictionary;
  locale: Locale;
}) {
  const t = dict.enquiryAnalytics;
  return (
    <form key={JSON.stringify(filters)} action={action} method="get" className="cb-pane mb-4 p-4">
      {range && <input type="hidden" name="range" value={range} />}
      <EnquiryFilterFields filters={filters} dict={dict} locale={locale} />
      <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
        <button
          type="submit"
          className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          {t.apply}
        </button>
        {Object.keys(filters).length > 0 && (
          <a
            href={range ? `${action}?range=${range}` : action}
            className="inline-flex h-8 items-center rounded-full bg-[var(--cb-well)] px-3.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            {t.clear}
          </a>
        )}
      </div>
    </form>
  );
}

export function EnquiryFilterFields({ filters, dict, locale }: {
  filters: EnquiryFilters;
  dict: Dictionary;
  locale: Locale;
}) {
  const t = dict.enquiryAnalytics;
  return (
    <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <legend className="mb-2.5 text-sm font-semibold">{t.filters}</legend>
      {ENQUIRY_FIELDS.map((field) => {
        const options = ENQUIRY_OPTIONS[field].map((value) => ({
          value, label: enquiryLabel(field, value, dict, locale),
        }));
        if (field === "buyerCountry") options.sort((a, b) => a.label.localeCompare(b.label, locale));
        return (
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-muted-foreground" key={field}>
            <span>{t.fields[field]}</span>
            <div className="relative w-full min-w-0">
              <select
                name={field}
                defaultValue={filters[field] ?? ""}
                className="h-9 w-full min-w-0 cursor-pointer appearance-none truncate rounded-full bg-[var(--cb-glass-2)] pl-3.5 pr-9 text-sm font-normal text-foreground shadow-[inset_0_0_0_1px_var(--cb-line-2)] transition-shadow focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">{t.all}</option>
                {options.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
          </label>
        );
      })}
    </fieldset>
  );
}
