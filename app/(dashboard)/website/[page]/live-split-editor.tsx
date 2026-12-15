"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  History,
  ImageIcon,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Type,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { kawadaPages } from "@/lib/kawada-pages";
import { isTemplateMediaSlot, websiteTextLimit } from "@/lib/kawada-editor";
import {
  patchKawadaDocument,
  type LiveMediaSlot,
} from "@/lib/kawada-live-patch";
import type { WebsiteCopyRow } from "@/lib/website-copy-history";
import type { MediaItem } from "./section-media";
import { saveVisualCopy } from "./actions";
import { CorbelSegmented, EXPO } from "@/components/corbel-dashboard";
import { LoaderGooeyBlobs } from "@/components/ui/loader-gooey-blobs";

const DESKTOP_WIDTH = 1440;
const DESKTOP_HEIGHT = 900;
const PHONE_WIDTH = 390;
const PHONE_HEIGHT = 844;

export type KawadaHistoryEntry = {
  id: string;
  position: number;
  version: number;
  action: string;
  before: string | null;
  after: string | null;
  userEmail: string | null;
  createdAt: string;
};

function elAtPoint(
  doc: Document,
  selector: string,
  x: number,
  y: number,
): HTMLElement | null {
  const candidates = [...doc.querySelectorAll<HTMLElement>(selector)]
    .map((el) => {
      const rect = el.getBoundingClientRect();
      return { el, rect, area: rect.width * rect.height };
    })
    .filter(
      ({ rect }) =>
        rect.width > 0 &&
        rect.height > 0 &&
        x >= rect.left &&
        x <= rect.right &&
        y >= rect.top &&
        y <= rect.bottom,
    )
    .sort((a, b) => a.area - b.area);
  return candidates[0]?.el ?? null;
}

export function LiveSplitEditor({
  page,
  language,
  proxyUrl,
  baseline,
  mediaSlots,
  rows,
  media,
  history = [],
  zh,
}: {
  page: string;
  language: string;
  liveUrl: string;
  proxyUrl: string;
  baseline: Record<string, string>;
  mediaSlots: LiveMediaSlot[];
  rows: WebsiteCopyRow[];
  media: MediaItem[];
  history?: KawadaHistoryEntry[];
  zh: boolean;
}) {
  const router = useRouter();
  const [phone, setPhone] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [frameReady, setFrameReady] = useState(false);
  const [kind, setKind] = useState<"navigate" | "copy" | "media">("navigate");
  const kindRef = useRef<"navigate" | "copy" | "media">(kind);
  useEffect(() => {
    kindRef.current = kind;
  }, [kind]);

  const [selectedPos, setSelectedPos] = useState<number | null>(null);
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [replacementPreview, setReplacementPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const isPatchingRef = useRef(false);
  const observerRef = useRef<MutationObserver | null>(null);
  const timersRef = useRef<number[]>([]);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  const rowByPos = useMemo(() => new Map(rows.map((r) => [r.position, r])), [rows]);
  const mediaById = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const slotById = useMemo(() => new Map(mediaSlots.map((s) => [s.id, s])), [mediaSlots]);

  const closePopup = useCallback(() => {
    setSelectedPos(null);
    setSelectedMediaId(null);
    setReplacementPreview("");
    setError("");
  }, []);

  useEffect(() => {
    if (selectedPos === null && selectedMediaId === null && !historyOpen && !fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (selectedPos !== null || selectedMediaId !== null || historyOpen) {
          closePopup();
          setHistoryOpen(false);
        } else if (fullscreen) {
          setFullscreen(false);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedPos, selectedMediaId, historyOpen, fullscreen, closePopup]);

  useEffect(() => {
    if (!fullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [fullscreen]);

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
  }, [phone]);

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
    let cleanupHandlers: (() => void) | undefined;
    const attachHandlers = () => {
      const win = frameRef.current?.contentWindow;
      const doc = frameRef.current?.contentDocument;
      if (!win || !doc || cleanupHandlers) return;

      doc
        .querySelectorAll("style[data-kawada-editor-style]")
        .forEach((s) => s.remove());
      const style = doc.createElement("style");
      style.dataset.kawadaEditorStyle = "true";
      style.textContent = `
        [data-kawada-mode="copy"] [data-kawada-pos],
        [data-kawada-mode="media"] [data-kawada-media-id] { cursor: pointer; transition: outline-color .15s; }
        [data-kawada-mode="copy"] [data-kawada-pos]:hover,
        [data-kawada-mode="copy"] [data-kawada-hover="true"] { outline: 2px solid #8952be !important; outline-offset: 3px !important; border-radius: 4px; }
        [data-kawada-mode="media"] [data-kawada-media-id] { outline: 1.5px dashed rgba(137,82,190,.55) !important; outline-offset: -2px !important; }
        [data-kawada-mode="media"] [data-kawada-hover="true"] { outline: 3px solid #db0082 !important; outline-offset: -3px !important; }
        [data-kawada-selected="true"] { outline: 3px solid #db0082 !important; outline-offset: 3px !important; border-radius: 4px; }
      `;
      doc.head.append(style);
      doc.documentElement.setAttribute("data-kawada-mode", kindRef.current);

      const onMove = (event: MouseEvent) => {
        if (kindRef.current === "navigate") {
          for (const el of doc.querySelectorAll("[data-kawada-hover='true']")) {
            el.removeAttribute("data-kawada-hover");
          }
          return;
        }
        const selector =
          kindRef.current === "media"
            ? "[data-kawada-media-id]"
            : "[data-kawada-pos]";
        const hit = elAtPoint(doc, selector, event.clientX, event.clientY);
        for (const el of doc.querySelectorAll("[data-kawada-hover='true']")) {
          if (el !== hit) el.removeAttribute("data-kawada-hover");
        }
        if (hit) hit.setAttribute("data-kawada-hover", "true");
      };

      const onClick = (event: MouseEvent) => {
        const target = event.target as Element | null;
        const mode = kindRef.current;
        const forceFollow = event.metaKey || event.ctrlKey;

        // 1. In Media mode: always edit media, never navigate away.
        if (mode === "media" && !forceFollow) {
          const hit = elAtPoint(doc, "[data-kawada-media-id]", event.clientX, event.clientY);
          const mediaId = hit?.dataset.kawadaMediaId;
          if (mediaId) {
            setSelectedPos(null);
            setSelectedMediaId(mediaId);
            setReplacementPreview("");
            setError("");
          }
          event.preventDefault();
          event.stopPropagation();
          return;
        }

        // 2. In Text mode: always edit text (including buttons & links!), never navigate away.
        if (mode === "copy" && !forceFollow) {
          const posOwner =
            (target?.closest?.("[data-kawada-pos]") as HTMLElement | null) ??
            elAtPoint(doc, "[data-kawada-pos]", event.clientX, event.clientY);
          if (posOwner) {
            const pos = Number(posOwner.dataset.kawadaPos);
            if (Number.isInteger(pos)) {
              setSelectedMediaId(null);
              setSelectedPos(pos);
              setError("");
            }
          }
          event.preventDefault();
          event.stopPropagation();
          return;
        }

        // 3. Navigate mode (or Cmd/Ctrl+Click): follow internal links cleanly inside the dashboard editor.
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
          if (parts.length > 2) return;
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

      doc.addEventListener("mousemove", onMove, true);
      doc.addEventListener("click", onClick, true);
      win.addEventListener("popstate", syncRouteFromFrame);
      cleanupHandlers = () => {
        doc.removeEventListener("mousemove", onMove, true);
        doc.removeEventListener("click", onClick, true);
        win.removeEventListener("popstate", syncRouteFromFrame);
      };
    };

    const ensurePatched = () => {
      if (applyPatch()) {
        attachObserver();
        attachHandlers();
      } else {
        raf = window.requestAnimationFrame(ensurePatched);
      }
    };
    ensurePatched();
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current = [];
      cleanupHandlers?.();
      observerRef.current?.disconnect();
      observerRef.current = null;
    };
  }, [applyPatch, attachObserver, syncRouteFromFrame, reloadKey, page, language, router]);

  // Sync mode & selected outline into the iframe.
  useEffect(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc?.documentElement) return;
    const root = doc.documentElement;
    root.setAttribute("data-kawada-mode", kind);
    for (const el of doc.querySelectorAll("[data-kawada-selected='true'], [data-kawada-hover='true']")) {
      el.removeAttribute("data-kawada-selected");
      el.removeAttribute("data-kawada-hover");
    }
    if (selectedPos !== null) {
      doc.querySelector(`[data-kawada-pos="${selectedPos}"]`)?.setAttribute("data-kawada-selected", "true");
    } else if (selectedMediaId) {
      doc.querySelector(`[data-kawada-media-id="${CSS.escape(selectedMediaId)}"]`)?.setAttribute("data-kawada-selected", "true");
    }
  }, [kind, selectedPos, selectedMediaId, frameReady]);

  function handleFrameLoad() {
    setFrameReady(true);
    syncRouteFromFrame();
    applyPatch();
    attachObserver();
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

  const chosenRow = selectedPos !== null ? rowByPos.get(selectedPos) : undefined;
  const chosenBase = selectedPos !== null ? baseline[String(selectedPos)] : undefined;
  const chosenText = chosenRow?.text ?? chosenBase ?? "";
  const chosenVersion = chosenRow?.version ?? 0;
  const maxTextLen = chosenBase ? websiteTextLimit(chosenBase) : 4000;

  const chosenMediaItem = selectedMediaId ? mediaById.get(selectedMediaId) : undefined;
  const chosenMediaSlot = selectedMediaId ? slotById.get(selectedMediaId) : undefined;
  const chosenMediaSrc = chosenMediaItem && chosenMediaItem.version > 0
    ? chosenMediaItem.url ?? `/api/website-media/${chosenMediaItem.id}?v=${chosenMediaItem.version}`
    : chosenMediaSlot?.originalUrl ?? "";
  const chosenMediaKind = chosenMediaItem?.kind ?? "image";

  const popupOpen =
    (kind === "copy" && selectedPos !== null && chosenBase !== undefined) ||
    (kind === "media" && Boolean(chosenMediaItem));

  async function saveText(nextText: string) {
    if (selectedPos === null || chosenBase === undefined || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await saveVisualCopy(page, language, [
        {
          position: selectedPos,
          original: chosenRow?.text ?? chosenBase,
          text: nextText,
          version: chosenVersion,
        },
      ]);
      if (result === "saved") {
        router.refresh();
        closePopup();
      } else {
        setError(
          result === "conflict"
            ? zh
              ? "内容已更改，请刷新后重试。"
              : "Content changed. Refresh before saving."
            : zh
              ? "请输入符合长度限制的文字。"
              : "Enter valid text within the character limit.",
        );
      }
    } catch {
      setError(zh ? "保存失败，请重试。" : "Save failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function saveMedia(form: FormData) {
    if (!chosenMediaItem || busy) return;
    setBusy(true);
    setError("");
    form.set("page", page);
    form.set("language", language);
    form.set("section", String(chosenMediaItem.section));
    form.set("id", chosenMediaItem.id);
    form.set("version", String(chosenMediaItem.version));
    form.set("kind", chosenMediaKind);
    form.set("label", chosenMediaItem.label);
    try {
      const response = await fetch("/api/website-media", {
        method: "POST",
        body: form,
      });
      if (response.ok) {
        router.refresh();
        closePopup();
      } else {
        const res = await response.json().catch(() => null);
        setError(res?.error ?? (zh ? "保存失败。" : "Save failed."));
      }
    } catch {
      setError(zh ? "保存失败，请重试。" : "Save failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRevert(entry: KawadaHistoryEntry) {
    if (!entry.before || busy) return;
    const current = rowByPos.get(entry.position);
    const currentVal = current?.text ?? baseline[String(entry.position)];
    if (!currentVal || currentVal === entry.before) return;
    setBusy(true);
    setError("");
    try {
      const result = await saveVisualCopy(page, language, [
        {
          position: entry.position,
          original: currentVal,
          text: entry.before,
          version: current?.version ?? 0,
        },
      ]);
      if (result === "saved") {
        router.refresh();
      } else {
        setError(
          zh
            ? "内容已更改，请刷新后重试。"
            : "Content changed. Refresh before reverting.",
        );
      }
    } catch {
      setError(zh ? "撤销失败，请重试。" : "Revert failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const targetWidth = phone ? PHONE_WIDTH : DESKTOP_WIDTH;
  const targetHeight = phone ? PHONE_HEIGHT : DESKTOP_HEIGHT;
  const scale =
    containerWidth > 0 ? Math.min(1, containerWidth / targetWidth) : 1;
  const scaledWidth = Math.round(targetWidth * scale);
  const scaledHeight = Math.round(targetHeight * scale);

  const toolBtn =
    "inline-flex items-center gap-1.5 rounded-full bg-[var(--cb-well)] px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-[var(--cb-primary-soft)]";

  return (
    <div className="relative min-w-0">
      <div
        className={
          fullscreen
            ? "fixed inset-0 z-[60] flex flex-col overflow-hidden bg-[var(--cb-bg)]"
            : "cb-pane overflow-hidden"
        }
      >
        <div
          className={`flex shrink-0 flex-wrap items-center gap-3 border-b border-[var(--cb-line)] px-4 py-2.5 text-sm ${
            fullscreen ? "bg-[var(--cb-float)]/95 backdrop-blur-xl" : ""
          }`}
        >
          <CorbelSegmented<"navigate" | "copy" | "media">
            small
            label={zh ? "编辑模式" : "Edit mode"}
            value={kind}
            onChange={(v) => {
              setKind(v);
              closePopup();
            }}
            items={[
              { id: "navigate", label: zh ? "浏览" : "Navigate" },
              { id: "copy", label: zh ? "文字" : "Text" },
              { id: "media", label: zh ? "媒体" : "Media" },
            ]}
          />
          <span className="text-xs text-muted-foreground max-md:hidden">
            {kind === "navigate"
              ? zh
                ? "正常点击页面链接以浏览和切换页面"
                : "Click links normally to browse and switch pages"
              : kind === "copy"
                ? zh
                  ? "点击任意文字或按钮即可编辑（不会跳转）"
                  : "Click any text or button to edit without leaving the page"
                : zh
                  ? "点击任意图片或视频即可替换"
                  : "Click any image or video on the page to replace"}
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                closePopup();
                setHistoryOpen(true);
              }}
              className={toolBtn}
            >
              <History size={13} />
              {zh ? "修改记录" : "History"}
              {history.length > 0 && (
                <span className="rounded-full bg-[var(--cb-primary-soft)] px-1.5 text-[10.5px] font-bold text-[var(--cb-primary-ink)]">
                  {history.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setPhone((v) => !v)}
              aria-pressed={phone}
              className={toolBtn}
            >
              {phone ? <Monitor size={13} /> : <Smartphone size={13} />}
              {phone ? (zh ? "桌面" : "Desktop") : zh ? "手机" : "Phone"}
            </button>
            <button
              type="button"
              onClick={() => setFullscreen((v) => !v)}
              aria-pressed={fullscreen}
              className={toolBtn}
              title={
                fullscreen
                  ? zh
                    ? "退出全屏 (Esc)"
                    : "Exit full screen (Esc)"
                  : zh
                    ? "全屏编辑"
                    : "Full screen"
              }
            >
              {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              <span className="max-sm:hidden">
                {fullscreen
                  ? zh
                    ? "退出全屏"
                    : "Exit full screen"
                  : zh
                    ? "全屏"
                    : "Full screen"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFrameReady(false);
                setReloadKey((k) => k + 1);
              }}
              className={toolBtn}
              aria-label={zh ? "刷新预览" : "Reload preview"}
            >
              <RefreshCw
                size={13}
                className={frameReady ? undefined : "animate-spin"}
              />
            </button>
          </div>
        </div>

        <div
          ref={viewportRef}
          className={`relative flex w-full justify-center bg-muted/20 ${
            fullscreen ? "flex-1 overflow-auto" : "overflow-hidden"
          }`}
        >
          <AnimatePresence>
            {!frameReady && (
              <motion.div
                className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[var(--cb-surface)]/85 backdrop-blur-md"
                initial={{ opacity: 1 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: EXPO }}
                role="status"
                aria-live="polite"
              >
                <LoaderGooeyBlobs size={18} color="var(--cb-primary)" />
                <p className="text-sm font-semibold">
                  {zh ? "正在加载实时预览…" : "Loading live preview…"}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
          <div
            className="relative overflow-hidden bg-white shadow-sm"
            style={
              fullscreen && !phone
                ? { width: "100%", height: "100%" }
                : {
                    width: containerWidth > 0 ? scaledWidth : "100%",
                    height: containerWidth > 0 ? scaledHeight : undefined,
                    aspectRatio:
                      containerWidth > 0
                        ? undefined
                        : `${targetWidth} / ${targetHeight}`,
                  }
            }
          >
            <iframe
              ref={frameRef}
              key={`${proxyUrl}-${reloadKey}`}
              src={proxyUrl}
              onLoad={handleFrameLoad}
              title={zh ? "Kawada 实时网站" : "Live Kawada website"}
              className="block border-0 bg-white"
              style={
                fullscreen && !phone
                  ? { width: "100%", height: "100%" }
                  : {
                      width: targetWidth,
                      height: targetHeight,
                      transform: `scale(${scale})`,
                      transformOrigin: "top left",
                    }
              }
            />
          </div>
        </div>
      </div>

      {/* Centered floating glass pop-up for clicked Text or Media */}
      <AnimatePresence>
        {popupOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <motion.div
              className="absolute inset-0 bg-black/30 backdrop-blur-[4px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={closePopup}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={
                kind === "copy"
                  ? zh
                    ? "编辑文字"
                    : "Edit text"
                  : zh
                    ? "替换媒体"
                    : "Replace media"
              }
              className="cb-float relative z-10 flex max-h-[85dvh] w-[min(480px,calc(100vw-32px))] flex-col overflow-hidden rounded-[26px]"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: 8,
                scale: 0.97,
                transition: { duration: 0.16 },
              }}
              transition={{ duration: 0.36, ease: EXPO }}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--cb-line)] px-5 py-4">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--cb-primary-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--cb-primary-ink)]">
                    {kind === "copy" ? (
                      <Type size={12} />
                    ) : (
                      <ImageIcon size={12} />
                    )}
                    {kind === "copy"
                      ? zh
                        ? "文字"
                        : "Text"
                      : chosenMediaKind === "video"
                        ? "Video"
                        : "Image"}
                  </span>
                  {kind === "copy" &&
                    chosenBase !== undefined &&
                    chosenText !== chosenBase && (
                      <span className="text-xs font-medium text-primary">
                        {zh ? "已修改" : "Modified"}
                      </span>
                    )}
                </div>
                <button
                  type="button"
                  onClick={closePopup}
                  aria-label={zh ? "关闭" : "Close"}
                  className="cb-muted grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="overflow-y-auto p-5">
                {kind === "copy" && selectedPos !== null && chosenBase !== undefined && (
                  <form
                    key={`copy-${selectedPos}-${chosenText}`}
                    action={(form) => saveText(String(form.get("text") ?? ""))}
                    className="space-y-4"
                  >
                    <textarea
                      name="text"
                      defaultValue={chosenText}
                      required
                      autoFocus
                      maxLength={maxTextLen}
                      rows={5}
                      aria-label={zh ? "文字内容" : "Text content"}
                      className="w-full rounded-2xl border border-[var(--cb-line-2)] bg-[var(--cb-well)] p-3.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    {error && (
                      <p role="alert" className="text-xs text-destructive">
                        {error}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {chosenText !== chosenBase && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => saveText(chosenBase)}
                          className="mr-auto inline-flex items-center gap-1.5 rounded-full border border-[var(--cb-line-2)] px-3.5 py-2 text-xs font-semibold transition-colors hover:bg-[var(--cb-well)] disabled:opacity-50"
                        >
                          <RotateCcw size={13} />
                          {zh ? "恢复原文" : "Reset"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={closePopup}
                        className="rounded-full px-3.5 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-[var(--cb-well)] hover:text-foreground"
                      >
                        {zh ? "取消" : "Cancel"}
                      </button>
                      <button
                        disabled={busy}
                        className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        {busy
                          ? zh
                            ? "保存中…"
                            : "Saving…"
                          : zh
                            ? "保存更改"
                            : "Save changes"}
                      </button>
                    </div>
                  </form>
                )}

                {kind === "media" && chosenMediaItem && (
                  <form
                    key={`media-${chosenMediaItem.id}`}
                    action={saveMedia}
                    className="space-y-4 text-sm"
                  >
                    <p className="truncate text-xs font-medium text-muted-foreground">
                      {chosenMediaItem.label}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="mb-1 text-xs font-medium text-muted-foreground">
                          {zh ? "当前" : "Current"}
                        </p>
                        <div className="flex h-28 items-center justify-center overflow-hidden rounded-xl bg-[var(--cb-well)]">
                          {chosenMediaKind === "video" ? (
                            <video
                              src={chosenMediaSrc}
                              controls
                              className="max-h-full max-w-full"
                            />
                          ) : (
                            <img
                              src={chosenMediaSrc}
                              alt={chosenMediaItem.label}
                              className="max-h-full max-w-full object-contain"
                            />
                          )}
                        </div>
                      </div>
                      <div>
                        <p className="mb-1 text-xs font-medium text-muted-foreground">
                          {zh ? "替换预览" : "New preview"}
                        </p>
                        <div className="flex h-28 items-center justify-center overflow-hidden rounded-xl bg-[var(--cb-well)]">
                          {replacementPreview ? (
                            chosenMediaKind === "video" ? (
                              <video
                                src={replacementPreview}
                                controls
                                className="max-h-full max-w-full"
                              />
                            ) : (
                              <img
                                src={replacementPreview}
                                alt="Replacement preview"
                                className="max-h-full max-w-full object-contain"
                              />
                            )
                          ) : (
                            <span className="px-3 text-center text-xs text-muted-foreground">
                              {zh ? "选择文件或链接" : "Pick a file or URL"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-primary/40 bg-primary/[0.04] px-4 py-4 text-center transition-colors hover:border-primary hover:bg-primary/[0.08]">
                      <span className="text-sm font-semibold">
                        {zh ? "点击上传文件" : "Click to upload"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {zh ? "最多 4 MB" : "Up to 4 MB"}
                      </span>
                      <input
                        type="file"
                        name="file"
                        accept={
                          chosenMediaKind === "video"
                            ? "video/mp4"
                            : "image/jpeg,image/png,image/webp,image/gif"
                        }
                        onChange={(event) => {
                          const file = event.currentTarget.files?.[0];
                          setReplacementPreview(
                            file ? URL.createObjectURL(file) : "",
                          );
                        }}
                        className="sr-only"
                      />
                    </label>
                    <input
                      type="url"
                      name="url"
                      placeholder={
                        zh
                          ? "或粘贴 HTTPS 图片/视频链接"
                          : "Or paste an HTTPS URL"
                      }
                      aria-label={zh ? "或 HTTPS 链接" : "Or HTTPS URL"}
                      onChange={(event) =>
                        setReplacementPreview(event.currentTarget.value)
                      }
                      className="w-full rounded-xl border border-[var(--cb-line-2)] bg-[var(--cb-well)] px-3.5 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    {error && (
                      <p role="alert" className="text-xs text-destructive">
                        {error}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {isTemplateMediaSlot(chosenMediaItem.id) &&
                        chosenMediaItem.version > 0 && (
                          <button
                            type="submit"
                            disabled={busy}
                            name="operation"
                            value="reset"
                            formNoValidate
                            className="mr-auto inline-flex items-center gap-1.5 rounded-full border border-[var(--cb-line-2)] px-3.5 py-2 text-xs font-semibold transition-colors hover:bg-[var(--cb-well)]"
                          >
                            <RotateCcw size={13} />
                            {zh ? "重置" : "Reset"}
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={closePopup}
                        className="rounded-full px-3.5 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-[var(--cb-well)] hover:text-foreground"
                      >
                        {zh ? "取消" : "Cancel"}
                      </button>
                      <button
                        disabled={busy}
                        className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        {zh ? "保存媒体" : "Save media"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Centered floating glass Change History pop-up */}
      <AnimatePresence>
        {historyOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <motion.div
              className="absolute inset-0 bg-black/30 backdrop-blur-[4px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setHistoryOpen(false)}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={zh ? "页面修改记录" : "Page change history"}
              className="cb-float relative z-10 flex max-h-[82dvh] w-[min(560px,calc(100vw-32px))] flex-col overflow-hidden rounded-[26px]"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: 8,
                scale: 0.97,
                transition: { duration: 0.16 },
              }}
              transition={{ duration: 0.36, ease: EXPO }}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--cb-line)] px-5 py-4">
                <div className="flex items-center gap-2">
                  <History size={16} className="text-primary" />
                  <h2 className="text-base font-semibold">
                    {zh ? "页面修改记录" : "Change history"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  aria-label={zh ? "关闭" : "Close"}
                  className="cb-muted grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="overflow-y-auto p-5">
                {error && (
                  <p role="alert" className="mb-3 text-xs text-destructive">
                    {error}
                  </p>
                )}
                {history.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    {zh
                      ? "此页面暂无修改记录。"
                      : "No edits recorded on this page yet."}
                  </p>
                ) : (
                  <ol className="space-y-3">
                    {history.map((entry) => {
                      const current = rowByPos.get(entry.position);
                      const currentVal = current?.text ?? baseline[String(entry.position)];
                      const canRevert = Boolean(
                        entry.before &&
                          currentVal &&
                          currentVal !== entry.before,
                      );
                      const when = new Intl.DateTimeFormat(
                        zh ? "zh-CN" : "en",
                        {
                          dateStyle: "medium",
                          timeStyle: "short",
                        },
                      ).format(new Date(entry.createdAt));
                      return (
                        <li
                          key={entry.id}
                          className="rounded-2xl bg-[var(--cb-well)] p-3.5 text-xs"
                        >
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              <span className="rounded-full bg-[var(--cb-primary-soft)] px-2 py-0.5 text-[10.5px] text-[var(--cb-primary-ink)]">
                                {entry.action === "reset"
                                  ? zh
                                    ? "重置"
                                    : "Reset"
                                  : entry.action === "restore"
                                    ? zh
                                      ? "恢复"
                                      : "Revert"
                                    : zh
                                      ? "修改"
                                      : "Edit"}
                              </span>
                              <span className="text-muted-foreground">
                                {entry.userEmail ?? "Editor"} · {when}
                              </span>
                            </span>
                            {canRevert && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleRevert(entry)}
                                className="inline-flex items-center gap-1 rounded-full bg-background/80 px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
                              >
                                <RotateCcw size={11} />
                                {zh ? "撤销此更改" : "Revert"}
                              </button>
                            )}
                          </div>
                          {entry.before && (
                            <p className="line-clamp-2 text-muted-foreground line-through">
                              {entry.before}
                            </p>
                          )}
                          {entry.after && (
                            <p className="mt-1 line-clamp-3 font-medium text-foreground">
                              {entry.after}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
