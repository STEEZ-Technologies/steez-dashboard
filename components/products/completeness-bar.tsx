"use client";

import { flushSync } from "react-dom";
import { useSelectProductTab } from "@/components/products/product-tabs";
import { useSetEditLanguage } from "@/components/shared/language-tabs";
import type { Completeness, CompletenessKey } from "@/lib/completeness";
import { useT } from "@/lib/i18n/provider";

// Fields that live in one language of the form, and the input to focus.
const LANG: Partial<Record<CompletenessKey, "en" | "zh">> = {
  nameZh: "zh",
  description: "en",
  descriptionZh: "zh",
};
const FIELD_ID: Partial<Record<CompletenessKey, string>> = {
  nameZh: "nameZh",
  description: "description",
  descriptionZh: "descriptionZh",
};

/** "Missing: Chinese name, Specs" under the edit page header. Each gap opens
 *  the tab (and language) it lives in and focuses the field. Hidden when the
 *  product is complete. */
export function CompletenessBar({ completeness }: { completeness: Completeness }) {
  const { dict } = useT();
  const selectTab = useSelectProductTab();
  const setLang = useSetEditLanguage();
  if (completeness.missing.length === 0) return null;

  function open(key: CompletenessKey, tab: Completeness["missing"][number]["tab"]) {
    flushSync(() => {
      selectTab?.(tab);
      const lang = LANG[key];
      if (lang) setLang?.(lang);
    });
    const id = FIELD_ID[key];
    const el = id ? document.getElementById(id) : null;
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  const pct = Math.round((completeness.done / Math.max(completeness.total, 1)) * 100);

  return (
    <div className="cb-pane rounded-[22px] p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold text-foreground">
          {dict.products.completenessHint}
        </p>
        <span className="rounded-full bg-[var(--cb-primary-soft)] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[var(--cb-primary-ink)]">
          {completeness.done}/{completeness.total}
        </span>
      </div>
      <div className="cb-well mt-2.5 h-1.5 overflow-hidden rounded-full">
        <div
          className="h-full rounded-full bg-primary transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {completeness.missing.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => open(m.key, m.tab)}
            className="rounded-full bg-[var(--cb-well)] px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-[var(--cb-primary-soft)] hover:text-[var(--cb-primary-ink)]"
          >
            {dict.products.gaps[m.key]}
          </button>
        ))}
      </div>
    </div>
  );
}
