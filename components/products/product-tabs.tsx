"use client";

import { createContext, useContext, useState } from "react";
import { flushSync } from "react-dom";
import { motion } from "motion/react";
import { EXPO, PillTabs } from "@/components/corbel-dashboard";

/* The product edit page split into tabs instead of one long scroll.
 *
 * Panels are `hidden`, never unmounted: Basics, Specs and Finder are all
 * parts of the one product <form>, so a Save pressed on any of them still
 * posts every field. The gallery, 3D models and box contents save themselves
 * and sit outside that form, in the same tabs.
 *
 * Outside a <ProductTabs> every panel shows — the New product page uses the
 * same form with no tabs. */

export type ProductTab = "basics" | "media" | "specs" | "finder";

// `short` is what a phone shows, so all four fit across 390px without a
// sideways-scrolling row that hides the last tab.
const TABS: { id: ProductTab; label: string; short: string }[] = [
  { id: "basics", label: "Basics", short: "Basics" },
  { id: "media", label: "Photos & 3D", short: "Media" },
  { id: "specs", label: "Specs & box", short: "Specs" },
  { id: "finder", label: "Finder quiz", short: "Finder" },
];

const KAWADA_TABS = {
  basics: "Overview",
  media: "Image gallery",
  specs: "Specifications",
} as const;

const isTab = (v: unknown): v is ProductTab => TABS.some((t) => t.id === v);

const TabContext = createContext<ProductTab | null>(null);
const SelectTabContext = createContext<((tab: ProductTab) => void) | null>(null);

/** Switch the edit page's tab from inside it (null outside <ProductTabs>). */
export function useSelectProductTab() {
  return useContext(SelectTabContext);
}

export function ProductTabs({
  initialTab,
  children,
  kawada = false,
}: {
  initialTab?: string;
  children: React.ReactNode;
  kawada?: boolean;
}) {
  const [tab, setTab] = useState<ProductTab>(isTab(initialTab) && (!kawada || initialTab !== "finder") ? initialTab : "basics");

  function select(next: ProductTab) {
    setTab(next);
    // Kept in the address so a reload lands back on the same tab.
    // replaceState, not a navigation: nothing refetches.
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url);
  }

  return (
    <TabContext.Provider value={tab}>
      <SelectTabContext.Provider value={select}>
      <div className="mb-5">
        <PillTabs<ProductTab>
          variant="ink"
          label="Product sections"
          value={tab}
          onSelect={(v) => select(v)}
          items={TABS.filter((t) => !kawada || t.id !== "finder").map((t) => ({
            id: t.id,
            label: kawada && t.id !== "finder" ? KAWADA_TABS[t.id] : t.label,
          }))}
        />
      </div>
      {/* A required field on a hidden tab can't show the browser's "please
          fill in" bubble, so Save would silently do nothing. Open its tab
          first, synchronously, so the browser can focus it. */}
      <div
        onInvalidCapture={(e) => {
          const owner = (e.target as HTMLElement).closest<HTMLElement>("[data-product-tab]");
          const target = owner?.dataset.productTab;
          if (isTab(target) && target !== tab) flushSync(() => select(target));
        }}
      >
        {children}
      </div>
      </SelectTabContext.Provider>
    </TabContext.Provider>
  );
}

export function ProductTabPanel({
  tab,
  children,
  className,
}: {
  tab: ProductTab | ProductTab[];
  children: React.ReactNode;
  className?: string;
}) {
  const active = useContext(TabContext);
  const shown = active === null || (Array.isArray(tab) ? tab.includes(active) : tab === active);
  return (
    <motion.div
      className={className}
      data-product-tab={Array.isArray(tab) ? tab[0] : tab}
      hidden={!shown}
      initial={false}
      animate={shown ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 12, scale: 0.99 }}
      transition={{ duration: 0.42, ease: EXPO }}
    >
      {children}
    </motion.div>
  );
}
