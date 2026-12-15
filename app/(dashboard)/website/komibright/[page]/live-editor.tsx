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
import { LoaderGooeyBlobs } from "@/components/ui/loader-gooey-blobs";
import {
  collectMediaSlots,
  patchKomibrightDocument,
  type CopyDraft,
  type MediaDraft,
  type MediaSlot,
  type TextSlot,
} from "@/lib/komibright-live-document";
import { komibrightPageFromPath } from "@/lib/komibright-website";
import { saveKomibrightCopy } from "./actions";
import { CorbelLand, CorbelSegmented, EXPO } from "@/components/corbel-dashboard";

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

function slotKindLabel(tag: string, zh: boolean) {
  if (/^H[1-6]$/.test(tag)) return zh ? "标题" : "Heading";
  if (tag === "P") return zh ? "段落" : "Paragraph";
  if (tag === "A") return zh ? "链接" : "Link";
  if (tag === "BUTTON") return zh ? "按钮" : "Button";
  if (tag === "LI") return zh ? "列表项" : "List item";
  return zh ? "文字" : "Text";
}

function mediaSlotAtPoint(doc: Document, x: number, y: number): MediaSlot | null {
  const candidates = collectMediaSlots(doc)
    .map((slot) => {
      const rect = slot.element.getBoundingClientRect();
      return { slot, rect, area: rect.width * rect.height };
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
  return candidates[0]?.slot ?? null;
}

export type CopyHistoryEntry = {
  id: string;
  position: number;
  version: number;
  action: string;
  before: string | null;
  after: string | null;
  userEmail: string | null;
  createdAt: string;
};

export function KomibrightLiveEditor({
  page,
  language,
  proxyUrl,
  copy,
  media,
  history = [],
  zh,
}: {
  page: string;
  language: string;
  liveUrl: string;
  proxyUrl: string;
  copy: CopyDraft[];
  media: MediaDraft[];
  history?: CopyHistoryEntry[];
  zh: boolean;
}) {
  const router = useRouter();
  const frame = useRef<HTMLIFrameElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const observer = useRef<MutationObserver | null>(null);
  const patching = useRef(false);
  const [width, setWidth] = useState(0);
  const [phone, setPhone] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [reload, setReload] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [frameReady, setFrameReady] = useState(false);
  const [textSlots, setTextSlots] = useState<TextSlot[]>([]);
  const [mediaSlots, setMediaSlots] = useState<MediaSlot[]>([]);
  const [kind, setKind] = useState<"navigate" | "copy" | "media">("navigate");
  const kindRef = useRef<"navigate" | "copy" | "media">(kind);
  useEffect(() => {
    kindRef.current = kind;
  }, [kind]);
  const [selected, setSelected] = useState<number | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [replacementPreview, setReplacementPreview] = useState("");
  const copyByPosition = useMemo(
    () => new Map(copy.map((row) => [row.position, row])),
    [copy],
  );
  const mediaBySection = useMemo(
    () => new Map(media.map((row) => [row.section, row])),
    [media],
  );

  const closePopup = useCallback(() => {
    setSelected(null);
    setReplacementPreview("");
    setError("");
  }, []);

  // Close pop-up (or exit fullscreen if no pop-up is open) on Escape.
  useEffect(() => {
    if (selected === null && !historyOpen && !fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (selected !== null || historyOpen) {
          closePopup();
          setHistoryOpen(false);
        } else if (fullscreen) {
          setFullscreen(false);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, historyOpen, fullscreen, closePopup]);

  useEffect(() => {
    if (!fullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [fullscreen]);

  useEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const measure = () => setWidth(node.clientWidth);
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(node);
    return () => resize.disconnect();
  }, []);

  const apply = useCallback(() => {
    const doc = frame.current?.contentDocument;
    if (!doc?.querySelector("main") || patching.current) return;
    patching.current = true;
    try {
      const slots = patchKomibrightDocument(doc, copy, media);
      setTextSlots((previous) =>
        previous.length === slots.textSlots.length &&
        previous.every((row, i) => row.original === slots.textSlots[i].original)
          ? previous
          : slots.textSlots,
      );
      setMediaSlots((previous) =>
        previous.length === slots.mediaSlots.length &&
        previous.every((row, i) => row.source === slots.mediaSlots[i].source)
          ? previous
          : slots.mediaSlots,
      );
    } finally {
      patching.current = false;
    }
  }, [copy, media]);

  useEffect(() => {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    let scheduled = 0;
    const onMove = (event: MouseEvent) => {
      if (kindRef.current !== "media") {
        for (const el of doc.querySelectorAll("[data-komibright-hover='true']")) {
          el.removeAttribute("data-komibright-hover");
        }
        return;
      }
      const hit = mediaSlotAtPoint(doc, event.clientX, event.clientY);
      for (const el of doc.querySelectorAll("[data-komibright-hover='true']")) {
        if (el !== hit?.element) el.removeAttribute("data-komibright-hover");
      }
      if (hit) hit.element.setAttribute("data-komibright-hover", "true");
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const mode = kindRef.current;
      const forceFollow = event.metaKey || event.ctrlKey;

      // In Media mode: always edit media, never navigate away.
      if (mode === "media" && !forceFollow) {
        const hit = mediaSlotAtPoint(doc, event.clientX, event.clientY);
        if (hit) {
          setSelected(hit.section);
          setReplacementPreview("");
          setError("");
        }
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      // In Text mode: always edit text (including buttons & links!), never navigate away.
      if (mode === "copy" && !forceFollow) {
        const owner = target?.closest(
          "[data-komibright-position]",
        ) as HTMLElement | null;
        if (owner) {
          setSelected(Number(owner.dataset.komibrightPosition));
          setError("");
        }
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      // Navigate mode (or Cmd/Ctrl+Click): follow internal links cleanly within the editor.
      const link = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (link) {
        const href = link.getAttribute("href") ?? "";
        if (
          href.startsWith("#") ||
          href.startsWith("mailto:") ||
          href.startsWith("tel:")
        )
          return;
        const url = new URL(href, doc.location.href);
        if (
          [
            doc.location.origin,
            "https://komibright.steez.digital",
            "https://komibright.com",
            "https://www.komibright.com",
          ].includes(url.origin)
        ) {
          const path = url.pathname.replace(/^\/api\/komibright-live/, "");
          const route = komibrightPageFromPath(path);
          if (route) {
            event.preventDefault();
            event.stopPropagation();
            router.push(
              `/website/komibright/${route.page}?lang=${route.language}`,
            );
          } else if (url.origin !== doc.location.origin) {
            event.preventDefault();
            window.open(url.href, "_blank", "noopener,noreferrer");
          }
        }
      }
    };
    doc.addEventListener("mousemove", onMove, true);
    doc.addEventListener("click", onClick, true);
    observer.current?.disconnect();
    observer.current = new MutationObserver(() => {
      if (patching.current || scheduled) return;
      scheduled = requestAnimationFrame(() => {
        scheduled = 0;
        apply();
      });
    });
    observer.current.observe(doc.documentElement, {
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["src", "srcset", "href", "poster"],
      subtree: true,
    });
    doc
      .querySelectorAll("style[data-komibright-editor-style]")
      .forEach((s) => s.remove());
    const style = doc.createElement("style");
    style.dataset.komibrightEditorStyle = "true";
    style.textContent = `
      [data-komibright-mode="copy"] [data-komibright-position],
      [data-komibright-mode="media"] [data-komibright-source] { cursor: pointer; transition: outline-color .15s; }
      [data-komibright-mode="copy"] [data-komibright-position]:hover { outline: 2px solid #0e6fb8 !important; outline-offset: 3px !important; border-radius: 4px; }
      [data-komibright-mode="media"] [data-komibright-source] { outline: 1.5px dashed rgba(14,111,184,.45) !important; outline-offset: -2px !important; }
      [data-komibright-mode="media"] [data-komibright-hover="true"] { outline: 3px solid #0e6fb8 !important; outline-offset: -3px !important; }
      [data-komibright-selected="true"] { outline: 3px solid #0e6fb8 !important; outline-offset: -3px !important; border-radius: 4px; }
    `;
    doc.head.append(style);
    apply();
    return () => {
      doc.removeEventListener("mousemove", onMove, true);
      doc.removeEventListener("click", onClick, true);
      observer.current?.disconnect();
      if (scheduled) cancelAnimationFrame(scheduled);
    };
  }, [apply, loaded, router]);

  // Sync active mode & selected outline into the iframe.
  useEffect(() => {
    const doc = frame.current?.contentDocument;
    if (!doc?.documentElement) return;
    const root = doc.documentElement;
    root.setAttribute("data-komibright-mode", kind);
    for (const el of doc.querySelectorAll("[data-komibright-selected='true'], [data-komibright-hover='true']")) {
      el.removeAttribute("data-komibright-selected");
      el.removeAttribute("data-komibright-hover");
    }
    if (selected === null) return;
    const activeEl =
      kind === "copy"
        ? textSlots.find((s) => s.position === selected)?.element
        : mediaSlots.find((s) => s.section === selected)?.element;
    if (activeEl) {
      activeEl.setAttribute("data-komibright-selected", "true");
    }
  }, [kind, selected, textSlots, mediaSlots, loaded]);

  function onFrameLoad() {
    setFrameReady(true);
    setLoaded((value) => value + 1);
    apply();
    window.setTimeout(apply, 300);
    window.setTimeout(apply, 1000);
  }

  const dimensions = phone ? PHONE : DESKTOP;
  const scale = width ? Math.min(1, width / dimensions.width) : 1;
  const chosenText =
    selected !== null
      ? textSlots.find((slot) => slot.position === selected)
      : undefined;
  const chosenMedia =
    selected !== null
      ? mediaSlots.find((slot) => slot.section === selected)
      : undefined;
  const chosenCopy = selected !== null ? copyByPosition.get(selected) : undefined;
  const chosenMediaDraft =
    selected !== null ? mediaBySection.get(selected) : undefined;
  const chosenMediaSrc = chosenMedia
    ? chosenMediaDraft?.version
      ? chosenMediaDraft.url ??
        `/api/komibright-website-media/${chosenMediaDraft.id}?v=${chosenMediaDraft.version}`
      : chosenMedia.source.startsWith("/")
        ? `/api/komibright-live${chosenMedia.source}`
        : chosenMedia.source
    : "";
  const currentText =
    chosenCopy && chosenCopy.original === chosenText?.original
      ? chosenCopy.text
      : chosenText?.original ?? "";

  const popupOpen =
    (kind === "copy" && Boolean(chosenText)) ||
    (kind === "media" && Boolean(chosenMedia));

  async function saveText(text: string) {
    if (!chosenText || selected === null || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await saveKomibrightCopy({
        page,
        language,
        position: selected,
        original: chosenText.original,
        expected: chosenCopy
          ? { text: chosenCopy.text, version: chosenCopy.version }
          : null,
        text,
      });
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
              ? "内容无效。"
              : "Invalid content.",
        );
      }
    } catch {
      setError(zh ? "保存失败，请重试。" : "Save failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function saveMedia(form: FormData) {
    if (!chosenMedia || selected === null || busy) return;
    setBusy(true);
    setError("");
    form.set("page", page);
    form.set("language", language);
    form.set("section", String(selected));
    form.set("source", chosenMedia.source);
    form.set("description", chosenMedia.label);
    form.set("version", String(chosenMediaDraft?.version ?? 0));
    try {
      const response = await fetch("/api/komibright-website-media", {
        method: "POST",
        body: form,
      });
      if (response.ok) {
        router.refresh();
        closePopup();
      } else {
        setError(
          (await response.json().catch(() => null))?.error ??
            (zh ? "保存失败。" : "Save failed."),
        );
      }
    } catch {
      setError(zh ? "保存失败。" : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  async function restoreFromHistory(entry: CopyHistoryEntry) {
    if (!entry.before || busy) return;
    const current = copyByPosition.get(entry.position);
    if (!current) return;
    setBusy(true);
    setError("");
    try {
      const result = await saveKomibrightCopy({
        page,
        language,
        position: entry.position,
        original: current.original,
        expected: { text: current.text, version: current.version },
        text: entry.before,
      });
      if (result === "saved") {
        router.refresh();
      } else {
        setError(
          zh
            ? "内容已更改，请刷新后重试。"
            : "Content changed. Refresh before restoring.",
        );
      }
    } catch {
      setError(zh ? "恢复失败，请重试。" : "Restore failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const toolBtn =
    "inline-flex items-center gap-1.5 rounded-full bg-[var(--cb-well)] px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-[var(--cb-primary-soft)]";

  return (
    <div className="relative min-w-0">
      <CorbelLand
        i={0}
        as="div"
        className={
          fullscreen
            ? "fixed inset-0 z-[60] flex flex-col overflow-hidden bg-[var(--cb-bg)]"
            : "cb-pane min-w-0 overflow-hidden"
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
              onClick={() => setPhone((value) => !value)}
              aria-pressed={phone}
              className={toolBtn}
            >
              {phone ? <Monitor size={13} /> : <Smartphone size={13} />}
              {phone ? (zh ? "桌面" : "Desktop") : zh ? "手机" : "Phone"}
            </button>
            <button
              type="button"
              onClick={() => setFullscreen((value) => !value)}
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
                setReload((value) => value + 1);
              }}
              className={toolBtn}
              aria-label={zh ? "刷新预览" : "Reload preview"}
            >
              <RefreshCw size={13} className={frameReady ? undefined : "animate-spin"} />
            </button>
          </div>
        </div>
        <div
          ref={viewport}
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
            className="overflow-hidden bg-white"
            style={
              fullscreen && !phone
                ? { width: "100%", height: "100%" }
                : {
                    width: width ? Math.round(dimensions.width * scale) : "100%",
                    height: width ? Math.round(dimensions.height * scale) : undefined,
                    aspectRatio: width
                      ? undefined
                      : `${dimensions.width}/${dimensions.height}`,
                  }
            }
          >
            <iframe
              key={`${proxyUrl}-${reload}`}
              ref={frame}
              src={proxyUrl}
              onLoad={onFrameLoad}
              title={zh ? "KomiBright 实时网站" : "Live KomiBright website"}
              className="block border-0 bg-white"
              style={
                fullscreen && !phone
                  ? { width: "100%", height: "100%" }
                  : {
                      width: dimensions.width,
                      height: dimensions.height,
                      transform: `scale(${scale})`,
                      transformOrigin: "top left",
                    }
              }
            />
          </div>
        </div>
      </CorbelLand>

      {/* Floating glass pop-up editor on top of the live website */}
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
              aria-label={kind === "copy" ? (zh ? "编辑文字" : "Edit text") : zh ? "替换媒体" : "Replace media"}
              className="cb-float relative z-10 flex max-h-[85dvh] w-[min(480px,calc(100vw-32px))] flex-col overflow-hidden rounded-[26px]"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97, transition: { duration: 0.16 } }}
              transition={{ duration: 0.36, ease: EXPO }}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--cb-line)] px-5 py-4">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--cb-primary-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--cb-primary-ink)]">
                    {kind === "copy" ? <Type size={12} /> : <ImageIcon size={12} />}
                    {kind === "copy" && chosenText
                      ? slotKindLabel(chosenText.element.tagName, zh)
                      : chosenMedia?.element.tagName === "VIDEO"
                        ? "Video"
                        : "Image"}
                  </span>
                  {kind === "copy" &&
                    chosenText &&
                    chosenCopy &&
                    chosenCopy.text !== chosenText.original && (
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
                {kind === "copy" && chosenText && (
                  <form
                    key={`copy-${selected}-${currentText}`}
                    action={(form) => saveText(String(form.get("text") ?? ""))}
                    className="space-y-4"
                  >
                    <textarea
                      name="text"
                      defaultValue={currentText}
                      required
                      autoFocus
                      maxLength={5000}
                      rows={5}
                      aria-label={zh ? "文字内容" : "Text content"}
                      className="w-full rounded-2xl border border-[var(--cb-line-2)] bg-[var(--cb-well)] p-3.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    {chosenCopy && chosenCopy.original !== chosenText.original && (
                      <p role="alert" className="text-xs text-destructive">
                        {zh
                          ? "网站原文已变化，请核对后重置。"
                          : "Live source changed. Review before editing."}
                      </p>
                    )}
                    {error && (
                      <p role="alert" className="text-xs text-destructive">
                        {error}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {chosenCopy && chosenCopy.text !== chosenText.original && (
                        <button
                          type="button"
                          disabled={
                            busy || chosenCopy.original !== chosenText.original
                          }
                          onClick={() => saveText(chosenText.original)}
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
                        disabled={
                          busy ||
                          (chosenCopy?.original !== undefined &&
                            chosenCopy.original !== chosenText.original)
                        }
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

                {kind === "media" && chosenMedia && (
                  <form
                    key={`media-${selected}`}
                    action={saveMedia}
                    className="space-y-4 text-sm"
                  >
                    <p className="truncate text-xs font-medium text-muted-foreground">
                      {chosenMedia.label}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <p className="mb-1 text-xs font-medium text-muted-foreground">
                          {zh ? "当前" : "Current"}
                        </p>
                        <div className="flex h-28 items-center justify-center overflow-hidden rounded-xl bg-[var(--cb-well)]">
                          {chosenMedia.element.tagName === "VIDEO" ? (
                            <video
                              src={chosenMediaSrc}
                              controls
                              className="max-h-full max-w-full"
                            />
                          ) : (
                            <img
                              src={chosenMediaSrc}
                              alt={chosenMedia.label}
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
                            chosenMedia.element.tagName === "VIDEO" ? (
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
                    <input
                      type="hidden"
                      name="kind"
                      value={
                        chosenMedia.element.tagName === "VIDEO"
                          ? "video"
                          : "image"
                      }
                    />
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
                          chosenMedia.element.tagName === "VIDEO"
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
                      {chosenMediaDraft && chosenMediaDraft.version > 0 && (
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
      {/* Floating glass History pop-up */}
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
              exit={{ opacity: 0, y: 8, scale: 0.97, transition: { duration: 0.16 } }}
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
                    {zh ? "此页面暂无修改记录。" : "No edits recorded on this page yet."}
                  </p>
                ) : (
                  <ol className="space-y-3">
                    {history.map((entry) => {
                      const current = copyByPosition.get(entry.position);
                      const canRestore = Boolean(
                        entry.before &&
                          current &&
                          current.text !== entry.before,
                      );
                      const when = new Intl.DateTimeFormat(zh ? "zh-CN" : "en", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(entry.createdAt));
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
                                  : zh
                                    ? "修改"
                                    : "Edit"}
                              </span>
                              <span className="text-muted-foreground">
                                {entry.userEmail ?? "Editor"} · {when}
                              </span>
                            </span>
                            {canRestore && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => restoreFromHistory(entry)}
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
