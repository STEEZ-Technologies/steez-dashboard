export type CopyDraft = { position: number; text: string; original: string; version: number };
export type MediaDraft = { id: string; section: number; kind: string; label: string; url: string | null; version: number };
export type TextSlot = { position: number; original: string; element: HTMLElement; nodes: Text[] };
export type MediaSlot = {
  section: number;
  source: string;
  label: string;
  mediaType: "image" | "video" | "bg";
  element: HTMLElement;
};

const TEXT_OWNERS = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "P", "LI", "A", "BUTTON", "LABEL", "FIGCAPTION", "DT", "DD", "TD", "TH"]);
const SKIP = "script, style, svg, noscript, [hidden], [aria-hidden='true']";

function textOwner(node: Text, main: Element): HTMLElement | null {
  let element = node.parentElement;
  while (element && element !== main) {
    if (TEXT_OWNERS.has(element.tagName)) return element as HTMLElement;
    element = element.parentElement;
  }
  return null;
}

export function collectTextSlots(doc: Document): TextSlot[] {
  const main = doc.querySelector("main");
  if (!main) return [];
  const walker = doc.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  const elements: HTMLElement[] = [];
  const groups = new Map<HTMLElement, Text[]>();
  let current: Node | null;
  while ((current = walker.nextNode())) {
    const node = current as Text;
    if (!node.textContent?.trim() || node.parentElement?.closest(SKIP)) continue;
    const owner = textOwner(node, main);
    if (owner) {
      if (!groups.has(owner)) { groups.set(owner, []); elements.push(owner); }
      groups.get(owner)!.push(node);
    }
  }
  return elements.map((element, position) => ({
    position,
    original: element.dataset.komibrightOriginal ?? groups.get(element)!.map(node => node.textContent ?? "").join("").replace(/\s+/g, " ").trim(),
    element,
    nodes: groups.get(element)!,
  })).filter(slot => slot.original);
}

function extractBgUrl(bg: string): string | null {
  const m = bg.match(/url\((["']?)(.*?)\1\)/i);
  if (!m || !m[2] || m[2].startsWith("data:")) return null;
  return m[2];
}

export function collectMediaSlots(doc: Document): MediaSlot[] {
  const main = doc.querySelector("main");
  if (!main) return [];
  const slots: MediaSlot[] = [];

  // 1. Direct <img> and <video> elements (keep exact section numbering stable).
  const direct = [...main.querySelectorAll<HTMLImageElement | HTMLVideoElement>("img, video")];
  direct.forEach((element, idx) => {
    const source =
      element.dataset.komibrightSource ??
      element.getAttribute("src") ??
      element.querySelector("source")?.getAttribute("src") ??
      "";
    if (!source) return;
    slots.push({
      section: idx,
      source,
      label: element.getAttribute("alt") || element.getAttribute("aria-label") || (element.tagName === "VIDEO" ? `Video ${idx + 1}` : `Image ${idx + 1}`),
      mediaType: element.tagName === "VIDEO" ? "video" : "image",
      element,
    });
  });

  // 2. CSS background-image: url(...) sections/divs (appended after direct elements).
  const view = doc.defaultView;
  let nextSection = direct.length;
  for (const el of main.querySelectorAll<HTMLElement>("*")) {
    if (el.tagName === "IMG" || el.tagName === "VIDEO") continue;
    const stored = el.dataset.komibrightBgSource;
    const inlineBg = el.style.backgroundImage;
    const computedBg = !stored && !inlineBg && view ? view.getComputedStyle(el).backgroundImage : "";
    const url = stored ?? extractBgUrl(inlineBg || computedBg);
    if (!url) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) continue;
    slots.push({
      section: nextSection++,
      source: url,
      label: el.getAttribute("aria-label") || `Background image ${slots.length + 1}`,
      mediaType: "bg",
      element: el,
    });
  }

  return slots;
}

export function patchKomibrightDocument(doc: Document, copy: CopyDraft[], media: MediaDraft[]) {
  for (const element of doc.querySelectorAll<HTMLElement>("[src], [href], [poster], [srcset]")) {
    for (const attribute of ["src", "href", "poster"]) {
      const value = element.getAttribute(attribute);
      if (value?.startsWith("/") && !value.startsWith("//") && !value.startsWith("/api/komibright-live/")
        && !value.startsWith("/api/komibright-website-media/")) {
        element.setAttribute(attribute, `/api/komibright-live${value}`);
      }
    }
    const srcset = element.getAttribute("srcset");
    if (srcset?.includes("/")) element.setAttribute("srcset", srcset.replace(/(^|,\s*)\/(?!\/|api\/komibright-live\/)/g, "$1/api/komibright-live/"));
  }
  const textSlots = collectTextSlots(doc);
  const drafts = new Map(copy.map(row => [row.position, row]));
  for (const slot of textSlots) {
    if (!slot.element.dataset.komibrightOriginal) slot.element.dataset.komibrightOriginal = slot.original;
    slot.element.dataset.komibrightPosition = String(slot.position);
    const draft = drafts.get(slot.position);
    if (!draft || draft.original !== slot.original || draft.text === slot.original) continue;
    if (slot.nodes.map(node => node.textContent ?? "").join("").replace(/\s+/g, " ").trim() === draft.text) continue;
    if (!slot.nodes.length) continue;
    slot.nodes[0].textContent = draft.text;
    for (const node of slot.nodes.slice(1)) node.textContent = "";
    slot.element.dataset.komibrightApplied = draft.text;
  }
  const mediaSlots = collectMediaSlots(doc);
  const overrides = new Map(media.map(row => [row.section, row]));
  for (const slot of mediaSlots) {
    const draft = overrides.get(slot.section);
    if (slot.mediaType === "bg") {
      if (!slot.element.dataset.komibrightBgSource) {
        slot.element.dataset.komibrightBgSource = slot.source;
      }
      slot.element.dataset.komibrightSource = slot.source;
      if (!draft || draft.version === 0) {
        const orig = slot.source.startsWith("/") && !slot.source.startsWith("/api/komibright-live/")
          ? `/api/komibright-live${slot.source}`
          : slot.source;
        if (slot.element.style.backgroundImage !== `url("${orig}")`) {
          slot.element.style.backgroundImage = `url("${orig}")`;
        }
        continue;
      }
      const src = draft.url ?? `/api/komibright-website-media/${draft.id}?v=${draft.version}`;
      if (slot.element.style.backgroundImage !== `url("${src}")`) {
        slot.element.style.backgroundImage = `url("${src}")`;
      }
      continue;
    }

    if (!slot.element.dataset.komibrightSource) {
      slot.element.dataset.komibrightSource = slot.source;
      slot.element.dataset.komibrightHadSrc = slot.element.hasAttribute("src") ? "1" : "0";
    }
    if (!draft || draft.version === 0) {
      if (slot.element.dataset.komibrightHadSrc === "0") slot.element.removeAttribute("src");
      else if (slot.element.getAttribute("src") !== slot.source) slot.element.setAttribute("src", slot.source);
      continue;
    }
    const src = draft.url ?? `/api/komibright-website-media/${draft.id}?v=${draft.version}`;
    if (slot.element.getAttribute("src") !== src) slot.element.setAttribute("src", src);
  }
  return { textSlots, mediaSlots };
}
