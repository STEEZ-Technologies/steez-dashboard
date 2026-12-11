"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  Smartphone,
} from "lucide-react";
import { kawadaPages } from "@/lib/kawada-pages";
import {
  patchKawadaDocument,
  type LiveMediaSlot,
} from "@/lib/kawada-live-patch";
import type { WebsiteCopyRow } from "@/lib/website-copy-history";
import type { MediaItem } from "./section-media";
import { SectionEditor } from "./section-editor";

const DESKTOP_WIDTH = 1440;
const DESKTOP_HEIGHT = 900;
const PHONE_WIDTH = 390;
const PHONE_HEIGHT = 844;

export function LiveSplitEditor({
  page,
  language,
  liveUrl,
  proxyUrl,
  baseline,
  mediaSlots,
  rows,
  media,
  zh,
  selected,
  openSection,
}: {
  page: string;
  language: string;
  liveUrl: string;
  proxyUrl: string;
  baseline: Record<string, string>;
  mediaSlots: LiveMediaSlot[];
  rows: WebsiteCopyRow[];
  media: MediaItem[];
  zh: boolean;
  selected?: number;
  openSection?: number;
}) {
  const router = useRouter();
  const [phone, setPhone] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const isPatchingRef = useRef(false);
  const observerRef = useRef<MutationObserver | null>(null);
  const timersRef = useRef<number[]>([]);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  const canvasMediaSig =
    page === "home"
      ? media
          .filter((m) => m.section === 6)
          .map((m) => `${m.id}:${m.version}`)
          .join(",")
      : "";
  const prevCanvasSig = useRef(canvasMediaSig);

  useEffect(() => {
    if (prevCanvasSig.current !== canvasMediaSig) {
      prevCanvasSig.current = canvasMediaSig;
      setReloadKey((k) => k + 1);
    }
  }, [canvasMediaSig]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => setContainerWidth(el.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, phone]);

  const applyPatch = useCallback(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc || doc.readyState === "loading" || !doc.querySelector("main")) {
      return false;
    }
    if (isPatchingRef.current) return true;
    isPatchingRef.current = true;
    try {
      patchKawadaDocument(doc, page, baseline, rows, media, mediaSlots);
    } finally {
      isPatchingRef.current = false;
    }
    return true;
  }, [page, baseline, rows, media, mediaSlots]);

  const attachObserver = useCallback(() => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    const doc = frameRef.current?.contentDocument;
    const main = doc?.querySelector("main");
    if (!doc || !main) return;

    let rafId = 0;
    const observer = new MutationObserver(() => {
      if (isPatchingRef.current || rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        applyPatch();
      });
    });
    observer.observe(main, { childList: true, subtree: true });
    observerRef.current = observer;
  }, [applyPatch]);

  const syncRouteFromFrame = useCallback(() => {
    try {
      const loc = frameRef.current?.contentWindow?.location;
      if (!loc) return;
      const parts = loc.pathname.split("/").filter(Boolean);
      const nextLang = parts[0];
      if (nextLang !== "en" && nextLang !== "zh" && nextLang !== "es") return;
      const nextPage = parts[1] ?? "home";
      if (!kawadaPages.some(([slug]) => slug === nextPage)) return;
      if (nextPage !== page || nextLang !== language) {
        router.push(`/website/${nextPage}?lang=${nextLang}`);
      }
    } catch {
      // Ignore cross-origin or transient iframe navigation states
    }
  }, [page, language, router]);

  useEffect(() => {
    let raf = 0;
    let cleanupNav: (() => void) | undefined;
    const attachNavSync = () => {
      const win = frameRef.current?.contentWindow;
      const doc = frameRef.current?.contentDocument;
      if (!win || !doc || cleanupNav) return;
      const onClick = (event: MouseEvent) => {
        const target = event.target as Element | null;
        const link = target?.closest?.("a[href]") as HTMLAnchorElement | null;
        if (!link) return;
        const href = link.getAttribute("href") ?? "";
        if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
        try {
          const dest = new URL(href, win.location.href);
          if (dest.origin !== win.location.origin) return;
          const parts = dest.pathname.split("/").filter(Boolean);
          const nextLang = parts[0];
          if (nextLang !== "en" && nextLang !== "zh" && nextLang !== "es") return;
          const nextPage = parts[1] ?? "home";
          if (parts.length > 2) return; // e.g. /en/products/slug or /en/news/slug -> let iframe handle
          if (!kawadaPages.some(([slug]) => slug === nextPage)) return;
          if (nextPage === page && nextLang === language) {
            if (!dest.hash) {
              event.preventDefault();
              event.stopPropagation();
            }
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          router.push(`/website/${nextPage}?lang=${nextLang}`);
        } catch {
          // Ignore malformed href
        }
      };
      doc.addEventListener("click", onClick, true);
      win.addEventListener("popstate", syncRouteFromFrame);
      cleanupNav = () => {
        doc.removeEventListener("click", onClick, true);
        win.removeEventListener("popstate", syncRouteFromFrame);
      };
    };
    const ensurePatched = () => {
      if (applyPatch()) {
        attachObserver();
        attachNavSync();
      } else {
        raf = window.requestAnimationFrame(ensurePatched);
      }
    };
    ensurePatched();
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
      cleanupNav?.();
      observerRef.current?.disconnect();
      observerRef.current = null;
    };
  }, [applyPatch, attachObserver, syncRouteFromFrame, reloadKey, page, language, router]);

  function handleFrameLoad() {
    syncRouteFromFrame();
    applyPatch();
    attachObserver();
    // Re-apply shortly after React hydration finishes
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [
      window.setTimeout(() => {
        syncRouteFromFrame();
        applyPatch();
        attachObserver();
      }, 250),
      window.setTimeout(() => {
        applyPatch();
      }, 900),
    ];
  }

  const targetWidth = phone ? PHONE_WIDTH : DESKTOP_WIDTH;
  const targetHeight = phone ? PHONE_HEIGHT : DESKTOP_HEIGHT;
  const scale =
    containerWidth > 0 ? Math.min(1, containerWidth / targetWidth) : 1;
  const scaledWidth = Math.round(targetWidth * scale);
  const scaledHeight = Math.round(targetHeight * scale);

  return (
    <div
      className={
        expanded
          ? "space-y-5"
          : "grid items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"
      }
    >
      <div
        className={`overflow-hidden rounded-xl border bg-card ${
          expanded ? "" : "xl:sticky xl:top-20"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 border-b bg-muted/30 px-3 py-2 text-sm">
          <span className="font-medium">
            {zh ? "实时网站" : "Live website"}
          </span>
          <span className="rounded bg-muted px-1.5 py-0.5 text-xs tabular-nums text-muted-foreground">
            {targetWidth} × {targetHeight}
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPhone((v) => !v)}
              aria-pressed={phone}
              className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted"
            >
              {phone ? <Monitor size={14} /> : <Smartphone size={14} />}
              {phone ? (zh ? "桌面视图" : "Desktop") : zh ? "手机视图" : "Phone"}
            </button>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-pressed={expanded}
              className="hidden items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted xl:inline-flex"
              title={
                expanded
                  ? zh
                    ? "恢复分栏视图"
                    : "Split view"
                  : zh
                  ? "加宽网站视图"
                  : "Expand live view"
              }
            >
              {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              {expanded ? (zh ? "分栏" : "Split") : zh ? "展开" : "Expand"}
            </button>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted"
              title={zh ? "刷新网站视图" : "Reload live website"}
            >
              <RefreshCw size={14} />
              {zh ? "刷新" : "Reload"}
            </button>
            <a
              href={liveUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted"
            >
              <ExternalLink size={14} />
              {zh ? "新窗口" : "Open"}
            </a>
          </div>
        </div>
        <div
          ref={viewportRef}
          className="flex w-full justify-center overflow-hidden bg-muted/20"
        >
          <div
            className="relative overflow-hidden bg-white shadow-sm"
            style={{
              width: containerWidth > 0 ? scaledWidth : "100%",
              height: containerWidth > 0 ? scaledHeight : undefined,
              aspectRatio:
                containerWidth > 0
                  ? undefined
                  : `${targetWidth} / ${targetHeight}`,
            }}
          >
            <iframe
              ref={frameRef}
              key={`${proxyUrl}-${reloadKey}`}
              src={proxyUrl}
              onLoad={handleFrameLoad}
              title={zh ? "Kawada 实时网站" : "Live Kawada website"}
              className="block border-0 bg-white"
              style={{
                width: targetWidth,
                height: targetHeight,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
              }}
            />
          </div>
        </div>
      </div>

      <div className="min-w-0">
        <SectionEditor
          page={page}
          language={language}
          rows={rows}
          media={media}
          zh={zh}
          selected={selected}
          openSection={openSection}
          baseline={baseline}
          returnView="live"
          compactMedia={!expanded}
        />
      </div>
    </div>
  );
}
