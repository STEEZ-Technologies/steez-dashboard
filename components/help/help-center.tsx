"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  Building2,
  ChartNoAxesCombined,
  ChevronDown,
  CircleHelp,
  Compass,
  Eye,
  FileText,
  FolderOpen,
  Gauge,
  Globe,
  History,
  Inbox,
  Keyboard,
  Languages,
  Newspaper,
  Package,
  PanelsTopLeft,
  Search,
  Send,
  Settings,
  Tags,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { MANUAL, type HelpLocale, type HelpTopic } from "@/lib/help/manual";
import { HelpSectionView } from "@/components/help/help-section";
import { CorbelLand, CorbelSegmented, EXPO } from "@/components/corbel-dashboard";

const TOPIC_ICONS: Record<string, LucideIcon> = {
  basics: Compass,
  publishing: Send,
  languages: Languages,
  overview: Gauge,
  analytics: ChartNoAxesCombined,
  enquiries: Inbox,
  products: Package,
  categories: Tags,
  news: Newspaper,
  resources: FolderOpen,
  documents: FileText,
  homepage: PanelsTopLeft,
  company: Building2,
  history: History,
  team: Users,
  settings: Settings,
  faq: CircleHelp,
};

/** Direct jump link from a help topic to the actual dashboard screen. */
const TOPIC_ROUTES: Record<string, string> = {
  overview: "/",
  analytics: "/",
  enquiries: "/leads",
  products: "/products",
  categories: "/categories",
  news: "/news",
  resources: "/resources",
  documents: "/resources/documents",
  homepage: "/homepage",
  publishing: "/preview",
  company: "/company",
  team: "/team",
  settings: "/settings",
};

const QUICK_ACTIONS: {
  href: string;
  tone: "sky" | "mint" | "lemon" | "coral";
  icon: LucideIcon;
  visibility?: "desktop" | "mobile";
  title: Record<HelpLocale, string>;
  desc: Record<HelpLocale, string>;
  cta: Record<HelpLocale, string>;
}[] = [
  {
    href: "/website",
    tone: "sky",
    icon: Globe,
    visibility: "desktop",
    title: { en: "Edit live website", zh: "编辑实时网站" },
    desc: {
      en: "Switch between Navigate, Text, and Media modes to click-edit anything — or revert in History.",
      zh: "在浏览、文字和媒体模式间切换，点击页面任意内容即可修改，并可在历史记录中一键撤销。",
    },
    cta: { en: "Open editor", zh: "打开编辑器" },
  },
  {
    href: "/content",
    tone: "sky",
    icon: Newspaper,
    visibility: "mobile",
    title: { en: "Manage site content", zh: "管理网站内容" },
    desc: {
      en: "Create and update news articles, events, resources, and company details right from mobile.",
      zh: "在手机端直接新建和更新资讯文章、活动、资料和公司信息。",
    },
    cta: { en: "Open content", zh: "打开内容管理" },
  },
  {
    href: "/products",
    tone: "mint",
    icon: Package,
    title: { en: "Manage products", zh: "管理产品目录" },
    desc: {
      en: "Update specs, photos, translations, and visibility, or check per-product traffic.",
      zh: "更新产品参数、图片、多语言内容和上下架状态，或查看单个产品流量。",
    },
    cta: { en: "View products", zh: "查看产品" },
  },
  {
    href: "/leads",
    tone: "lemon",
    icon: Inbox,
    title: { en: "Track enquiries", zh: "跟进客户询盘" },
    desc: {
      en: "Filter leads by status or buyer profile, add notes, and log won deal values.",
      zh: "按状态或买家条件筛选询盘，记录跟进备注并填写成交金额。",
    },
    cta: { en: "Open inbox", zh: "查看询盘" },
  },
  {
    href: "/preview",
    tone: "coral",
    icon: Eye,
    title: { en: "Review & publish", zh: "预览并发布" },
    desc: {
      en: "Inspect unpublished drafts side by side and push approved updates to your live site.",
      zh: "检查所有待发布草稿，确认无误后一键推送到线上网站。",
    },
    cta: { en: "Review drafts", zh: "查看草稿" },
  },
];

const SHORTCUTS: { keys: string[]; label: Record<HelpLocale, string> }[] = [
  { keys: ["⌘", "K"], label: { en: "Quick search across pages & products", zh: "全局搜索页面与产品" } },
  { keys: ["⌘ / Ctrl", "Click"], label: { en: "Follow a link while in Text or Media edit mode", zh: "在文字或媒体编辑模式下直接打开链接" } },
  { keys: ["Esc"], label: { en: "Close any floating editor or dialog", zh: "关闭当前弹窗或浮层编辑器" } },
];

function topicMatchesQuery(topic: HelpTopic, q: string, locale: HelpLocale): boolean {
  const needle = q.toLowerCase();
  if (topic.title[locale].toLowerCase().includes(needle)) return true;
  if (topic.summary[locale].toLowerCase().includes(needle)) return true;
  return topic.sections.some((s) => {
    if (s.heading[locale].toLowerCase().includes(needle)) return true;
    if (s.body?.some((p) => p[locale].toLowerCase().includes(needle))) return true;
    if (s.steps?.some((st) => st[locale].toLowerCase().includes(needle))) return true;
    if (s.note?.text[locale].toLowerCase().includes(needle)) return true;
    return false;
  });
}

export function HelpCenter({
  locale,
  labels,
}: {
  locale: HelpLocale;
  labels: { tip: string; warning: string };
}) {
  const [query, setQuery] = useState("");
  const [chapterIdx, setChapterIdx] = useState<string>("all");
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());

  // Deep-link support from (i) info buttons: /help#products etc.
  useEffect(() => {
    const openFromHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      setOpenIds((prev) => {
        if (prev.has(id)) return prev;
        const next = new Set(prev);
        next.add(id);
        return next;
      });
      requestAnimationFrame(() => {
        const el = document.getElementById(id);
        el?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "start",
        });
      });
    };
    const raf = requestAnimationFrame(openFromHash);
    window.addEventListener("hashchange", openFromHash);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("hashchange", openFromHash);
    };
  }, []);

  const trimmed = query.trim();

  const chapterItems = useMemo(
    () => [
      { id: "all", label: locale === "zh" ? "全部" : "All" },
      ...MANUAL.map((ch, idx) => ({
        id: String(idx),
        label: ch.title[locale],
      })),
    ],
    [locale],
  );

  const visibleChapters = useMemo(() => {
    const base =
      chapterIdx === "all" || trimmed
        ? MANUAL
        : MANUAL.filter((_, idx) => String(idx) === chapterIdx);

    return base
      .map((ch) => ({
        ...ch,
        topics: trimmed ? ch.topics.filter((t) => topicMatchesQuery(t, trimmed, locale)) : ch.topics,
      }))
      .filter((ch) => ch.topics.length > 0);
  }, [chapterIdx, trimmed, locale]);

  const totalMatches = useMemo(
    () => visibleChapters.reduce((sum, ch) => sum + ch.topics.length, 0),
    [visibleChapters],
  );

  const toggleTopic = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="corbel-stagger space-y-6">
      {/* 1. Quick-start visual action cards */}
      {!trimmed && (
        <section aria-label={locale === "zh" ? "常用操作" : "Quick start"} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {QUICK_ACTIONS.map((card, i) => {
            const Icon = card.icon;
            const visClass =
              card.visibility === "desktop"
                ? "hidden lg:block"
                : card.visibility === "mobile"
                  ? "lg:hidden"
                  : "";
            return (
              <CorbelLand key={card.href} i={i} as="div" className={visClass}>
                <Link
                  href={card.href}
                  className={`cb-tile cb-${card.tone} group flex h-full flex-col justify-between gap-4 rounded-[22px] p-5 transition-transform duration-300 hover:-translate-y-0.5`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="grid size-9 place-items-center rounded-xl bg-black/10 [.cb-ocean_&]:bg-white/15">
                        <Icon className="size-[18px]" strokeWidth={1.9} aria-hidden />
                      </span>
                      <ArrowUpRight
                        className="size-4 opacity-60 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                        aria-hidden
                      />
                    </div>
                    <h2 className="text-[15px] font-semibold leading-snug">{card.title[locale]}</h2>
                    <p className="cb-muted text-[12.5px] leading-relaxed">{card.desc[locale]}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-[12.5px] font-semibold">
                    {card.cta[locale]}
                  </span>
                </Link>
              </CorbelLand>
            );
          })}
        </section>
      )}

      {/* 2. Search + Chapter filter bar */}
      <CorbelLand i={2} as="div" className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-[360px]">
          <Search
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locale === "zh"
                ? "搜索指南、功能或问题…"
                : "Search guides, features, or questions…"
            }
            className="h-10 w-full rounded-full bg-[var(--cb-glass-2)] pl-10 pr-9 text-sm shadow-[inset_0_0_0_1px_var(--cb-line-2)] backdrop-blur-md placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={locale === "zh" ? "清除搜索" : "Clear search"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-[var(--cb-well)] hover:text-foreground"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="max-w-full overflow-x-auto">
          <CorbelSegmented
            label={locale === "zh" ? "帮助分类" : "Help chapters"}
            items={chapterItems}
            value={trimmed ? "all" : chapterIdx}
            onChange={(v) => {
              setQuery("");
              setChapterIdx(v);
            }}
            small
          />
        </div>
      </CorbelLand>

      {/* 3. Filtered topic cards */}
      {totalMatches === 0 ? (
        <CorbelLand i={3} as="div" className="cb-pane flex min-h-[180px] flex-col items-center justify-center rounded-[22px] p-8 text-center">
          <p className="text-sm font-semibold">
            {locale === "zh" ? `未找到与“${trimmed}”相关的帮助内容` : `No help topics matching “${trimmed}”`}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {locale === "zh" ? "试试搜索“发布”、“产品”、“询盘”或“语言”。" : "Try searching for “publish”, “products”, “enquiries”, or “languages”."}
          </p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-4 rounded-full bg-[var(--cb-well)] px-3.5 py-1.5 text-xs font-semibold hover:bg-[var(--cb-glass-3)]"
          >
            {locale === "zh" ? "显示全部指南" : "Show all guides"}
          </button>
        </CorbelLand>
      ) : (
        <div className="space-y-6">
          {visibleChapters.map((chapter, ci) => (
            <CorbelLand key={chapter.title.en} i={Math.min(ci + 3, 6)} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {chapter.title[locale]}
                </h2>
                <span className="text-xs text-muted-foreground">
                  {chapter.topics.length} {locale === "zh" ? "篇指南" : chapter.topics.length === 1 ? "guide" : "guides"}
                </span>
              </div>

              <div className="grid items-start gap-3 lg:grid-cols-2">
                {chapter.topics.map((topic) => {
                  const Icon = TOPIC_ICONS[topic.id] ?? CircleHelp;
                  const isOpen = openIds.has(topic.id) || (Boolean(trimmed) && totalMatches <= 3);
                  const route = TOPIC_ROUTES[topic.id];
                  const stepCount = topic.sections.reduce(
                    (sum, s) => sum + (s.steps?.length ?? 0),
                    0,
                  );

                  return (
                    <article
                      key={topic.id}
                      id={topic.id}
                      className="cb-pane scroll-mt-24 overflow-hidden rounded-[20px] transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleTopic(topic.id)}
                        className="flex w-full items-start justify-between gap-3.5 p-4 text-left transition-colors hover:bg-[var(--cb-well)]"
                      >
                        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
                          <Icon className="size-[18px]" strokeWidth={1.85} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1 space-y-1">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-foreground">{topic.title[locale]}</span>
                            {stepCount > 0 && (
                              <span className="rounded-full bg-[var(--cb-well)] px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                {stepCount} {locale === "zh" ? "步" : "steps"}
                              </span>
                            )}
                          </span>
                          <span className="block line-clamp-2 text-[12.5px] leading-relaxed text-muted-foreground">
                            {topic.summary[locale]}
                          </span>
                        </span>
                        <ChevronDown
                          className={`mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                          aria-hidden
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            key="body"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.28, ease: EXPO }}
                            className="overflow-hidden"
                          >
                            <div className="space-y-5 border-t border-[var(--cb-line)] px-4 py-5 sm:px-5">
                              {route && (
                                <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--cb-well)] px-3.5 py-2.5 text-xs">
                                  <span className="text-muted-foreground">
                                    {locale === "zh" ? "想直接操作？" : "Ready to try it?"}
                                  </span>
                                  <Link
                                    href={route}
                                    className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1 font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                                  >
                                    {locale === "zh" ? "前往页面" : "Open page"}
                                    <ArrowUpRight className="size-3.5" aria-hidden />
                                  </Link>
                                </div>
                              )}
                              <div className="grid gap-5">
                                {topic.sections.map((s, idx) => (
                                  <HelpSectionView
                                    key={idx}
                                    section={s}
                                    locale={locale}
                                    labels={labels}
                                  />
                                ))}
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </article>
                  );
                })}
              </div>
            </CorbelLand>
          ))}
        </div>
      )}

      {/* 4. Keyboard shortcuts cheat sheet */}
      <CorbelLand i={6} as="section" className="cb-pane rounded-[22px] p-5">
        <div className="mb-3.5 flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xl bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
            <Keyboard className="size-4" aria-hidden />
          </span>
          <h2 className="text-sm font-semibold">
            {locale === "zh" ? "实用快捷键" : "Handy keyboard shortcuts"}
          </h2>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {SHORTCUTS.map((sc) => (
            <div
              key={sc.keys.join("+")}
              className="flex flex-col justify-between gap-2 rounded-2xl bg-[var(--cb-glass-2)] p-3.5 shadow-[inset_0_0_0_1px_var(--cb-line)]"
            >
              <div className="flex flex-wrap items-center gap-1">
                {sc.keys.map((k, idx) => (
                  <span key={k} className="inline-flex items-center gap-1">
                    {idx > 0 && <span className="text-xs text-muted-foreground">+</span>}
                    <kbd className="rounded-lg bg-[var(--cb-well)] px-2 py-0.5 font-mono text-[11px] font-semibold shadow-[inset_0_0_0_1px_var(--cb-line-2)]">
                      {k}
                    </kbd>
                  </span>
                ))}
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">{sc.label[locale]}</p>
            </div>
          ))}
        </div>
      </CorbelLand>
    </div>
  );
}
