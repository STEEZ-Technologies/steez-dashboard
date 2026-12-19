"use client";

import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { EXPO, PillTabs } from "@/components/corbel-dashboard";
import { useT } from "@/lib/i18n/provider";

export type ContentTab = "news" | "resources" | "company" | "homepage";

const VALID_TABS: readonly ContentTab[] = ["news", "resources", "company", "homepage"];

function resolveInitialTab(raw: string | undefined, showResources: boolean): ContentTab {
  if (raw && (VALID_TABS as readonly string[]).includes(raw)) {
    const tab = raw as ContentTab;
    if (tab === "resources" && !showResources) return "news";
    return tab;
  }
  return "news";
}

export function ContentHub({
  initialTab,
  showResources,
  counts,
  newsPanel,
  resourcesPanel,
  companyPanel,
  homepagePanel,
}: {
  initialTab?: string;
  showResources: boolean;
  counts: {
    news: number;
    resources: number;
    offices: number;
  };
  newsPanel: ReactNode;
  resourcesPanel?: ReactNode;
  companyPanel: ReactNode;
  homepagePanel: ReactNode;
}) {
  const { dict, locale } = useT();
  const [tab, setTab] = useState<ContentTab>(() => resolveInitialTab(initialTab, showResources));

  const tabs: { id: ContentTab; label: string; count?: number }[] = [
    { id: "news", label: dict.nav.news, count: counts.news || undefined },
    ...(showResources
      ? [{ id: "resources" as const, label: dict.nav.resources, count: counts.resources || undefined }]
      : []),
    { id: "company", label: dict.nav.company, count: counts.offices || undefined },
    { id: "homepage", label: dict.nav.homepage },
  ];

  function select(next: ContentTab) {
    setTab(next);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  }

  return (
    <div className="min-w-0 space-y-5">
      <div className="max-w-full">
        <PillTabs<ContentTab>
          variant="ink"
          label={locale === "zh" ? "内容分区" : "Content sections"}
          value={tab}
          onSelect={select}
          items={tabs}
        />
      </div>

      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 12, scale: 0.992 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.42, ease: EXPO }}
        className="min-w-0 space-y-6"
      >
        {tab === "news" && newsPanel}
        {tab === "resources" && showResources && resourcesPanel}
        {tab === "company" && companyPanel}
        {tab === "homepage" && homepagePanel}
      </motion.div>
    </div>
  );
}
