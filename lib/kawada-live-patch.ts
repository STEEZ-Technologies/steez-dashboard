import { isFixedWebsiteText } from "@/lib/kawada-editor";
import type { WebsiteCopyRow } from "@/lib/website-copy-history";

export type LiveMediaItem = {
  id: string;
  section: number;
  kind: string;
  label: string;
  url: string | null;
  version: number;
};

export type LiveMediaSlot = {
  id: string;
  originalUrl: string;
};

const OWNERS = new Set([
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "P",
  "LI",
  "BUTTON",
  "A",
  "LABEL",
  "OPTION",
  "DT",
  "DD",
  "TD",
  "TH",
  "FIGCAPTION",
  "DIV",
  "SECTION",
]);

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function urlPath(value: string): string {
  try {
    const parsed = new URL(value, "https://kawada.steez.digital");
    if (parsed.pathname.endsWith("/_next/image")) {
      const inner = parsed.searchParams.get("url");
      if (inner) return urlPath(inner);
    }
    return parsed.pathname.replace(/^\/api\/kawada-live/, "");
  } catch {
    return (value.split("?")[0] ?? value).replace(/^\/api\/kawada-live/, "");
  }
}

function mediaStem(pathname: string): string {
  return pathname
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/([-_](?:\d{3,4}w?|\d+x))$/i, "");
}

function extractSrcsetUrls(srcset: string | null): string[] {
  if (!srcset) return [];
  return srcset
    .split(",")
    .map((part) => part.trim().split(/\s+/)[0] ?? "")
    .filter(Boolean);
}

function normLoose(value: string): string {
  return value.toLowerCase().replace(/[\s\u00a0]+/g, " ").trim();
}

function findOwner(node: Node, root: Element): HTMLElement | null {
  let cur: Element | null = node.parentElement;
  while (cur && cur !== root) {
    if (OWNERS.has(cur.tagName)) return cur as HTMLElement;
    cur = cur.parentElement;
  }
  return root as HTMLElement;
}

type TextGroup = {
  owner: HTMLElement;
  blurReveal: HTMLElement | null;
  nodes: Text[];
  text: string;
};

function collectMainGroups(doc: Document): TextGroup[] {
  const main = doc.querySelector("main");
  if (!main) return [];

  const groups: TextGroup[] = [];
  const walker = doc.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  let current: Node | null;

  while ((current = walker.nextNode())) {
    const textNode = current as Text;
    if (!textNode.textContent?.trim()) continue;
    const parent = textNode.parentElement;
    if (!parent) continue;
    if (
      parent.closest("svg, style, script, [hidden], .kwf-shader-trigger") ||
      parent.closest("[data-kawada-hidden='1']")
    ) {
      continue;
    }

    const blurReveal = parent.closest<HTMLElement>(".blur-reveal");
    if (blurReveal) {
      const last = groups[groups.length - 1];
      if (last && last.blurReveal === blurReveal) {
        last.nodes.push(textNode);
      } else {
        const srText =
          blurReveal.dataset.kawadaOrig ??
          blurReveal.querySelector(".sr-only")?.textContent ??
          blurReveal.textContent ??
          "";
        groups.push({
          owner: findOwner(textNode, main) ?? blurReveal,
          blurReveal,
          nodes: [textNode],
          text: normalizeText(srText),
        });
      }
      continue;
    }

    const owner = findOwner(textNode, main);
    if (!owner) continue;
    const last = groups[groups.length - 1];
    if (last && !last.blurReveal && last.owner === owner) {
      last.nodes.push(textNode);
    } else {
      groups.push({ owner, blurReveal: null, nodes: [textNode], text: "" });
    }
  }

  for (const group of groups) {
    if (!group.blurReveal) {
      const raw = group.nodes
        .map((n, idx) => {
          const s = n.textContent ?? "";
          if (idx > 0) {
            const prev = n.parentElement?.previousSibling ?? n.previousSibling;
            if (
              prev &&
              prev.nodeType === Node.TEXT_NODE &&
              !prev.textContent?.trim() &&
              (prev.textContent?.length ?? 0) > 0
            ) {
              return " " + s;
            }
          }
          return s;
        })
        .join("");
      group.text = normalizeText(raw);
    }
  }

  return groups;
}

function applyTextToGroup(
  doc: Document,
  group: TextGroup,
  orig: string,
  targetText: string | null,
) {
  const tagTarget = group.blurReveal ?? group.owner;
  const isDefault = targetText === orig;
  const wasPatched = tagTarget.dataset.kawadaPatched === "1";
  if (isDefault && !wasPatched) return;

  tagTarget.dataset.kawadaPatched = isDefault ? "0" : "1";

  if (group.blurReveal) {
    const el = group.blurReveal;
    if (targetText === null) {
      el.style.display = "none";
      return;
    }
    el.style.display = "";
    const sr = el.querySelector(".sr-only");
    if (sr) sr.textContent = targetText;
    const existing = el.querySelector<HTMLElement>("[data-kawada-reveal='1']");
    if (isDefault) {
      existing?.remove();
      el.querySelectorAll<HTMLElement>("[aria-hidden='true']").forEach((s) => {
        s.style.display = "";
      });
    } else {
      el.querySelectorAll<HTMLElement>(
        "[aria-hidden='true']:not([data-kawada-reveal='1'])",
      ).forEach((s) => {
        s.style.display = "none";
      });
      const span = existing ?? doc.createElement("span");
      span.dataset.kawadaReveal = "1";
      span.setAttribute("aria-hidden", "true");
      span.textContent = targetText;
      if (!existing) el.append(span);
    }
    return;
  }

  if (group.owner.id === "hero-heading") {
    const first = group.owner.querySelector<HTMLElement>(".loren-line-first");
    const second = group.owner.querySelector<HTMLElement>(".loren-line-second");
    if (first && second) {
      if (targetText === null) {
        group.owner.style.display = "none";
        group.owner.dataset.kawadaHidden = "1";
      } else {
        if (group.owner.dataset.kawadaHidden === "1") {
          group.owner.style.display = "";
          delete group.owner.dataset.kawadaHidden;
        }
        first.style.whiteSpace = isDefault ? "" : "normal";
        if (isDefault) {
          // Restore line split from baseline if space-separated isn't trivial, keep single text if restored
          first.textContent = targetText;
          second.textContent = "";
        } else {
          first.textContent = targetText;
          second.textContent = "";
        }
      }
      return;
    }
  }

  if (group.owner.id === "inside-heading") {
    if (targetText === null) {
      group.owner.style.display = "none";
      group.owner.dataset.kawadaHidden = "1";
      return;
    }
    if (group.owner.dataset.kawadaHidden === "1") {
      group.owner.style.display = "";
      delete group.owner.dataset.kawadaHidden;
    }
    group.owner.setAttribute("aria-label", targetText);
    const padSpan =
      group.owner.querySelector<HTMLElement>("[data-kawada-pad='1']") ??
      doc.createElement("span");
    if (isDefault) {
      padSpan.remove();
      group.owner
        .querySelectorAll<HTMLElement>(":scope > span[aria-hidden='true']")
        .forEach((s) => {
          s.style.display = "";
        });
    } else {
      group.owner
        .querySelectorAll<HTMLElement>(":scope > span[aria-hidden='true']")
        .forEach((s) => {
          s.style.display = "none";
        });
      padSpan.dataset.kawadaPad = "1";
      padSpan.textContent = targetText;
      if (!padSpan.parentElement) group.owner.append(padSpan);
    }
    return;
  }

  if (targetText === null) {
    for (const n of group.nodes) n.textContent = "";
    if (!group.owner.textContent?.trim() && !group.owner.querySelector("img, video, svg")) {
      group.owner.style.display = "none";
      group.owner.dataset.kawadaHidden = "1";
    }
    return;
  }

  if (group.owner.dataset.kawadaHidden === "1") {
    group.owner.style.display = "";
    delete group.owner.dataset.kawadaHidden;
  }

  group.nodes[0].textContent = targetText;
  for (let i = 1; i < group.nodes.length; i++) {
    group.nodes[i].textContent = "";
  }
}

export function patchKawadaDocument(
  doc: Document,
  page: string,
  baseline: Record<string, string>,
  rows: WebsiteCopyRow[],
  media: LiveMediaItem[],
  mediaSlots: LiveMediaSlot[],
) {
  const main = doc.querySelector("main");
  if (!main) return;

  // 1. Patch media assets (and tag every template media slot so Media mode can click it)
  const mediaById = new Map(media.map((m) => [m.id, m]));
  const slotIdByPath = new Map<string, string>();
  const slotIdByStem = new Map<string, string>();
  const updatedByPath = new Map<string, { url: string; label: string }>();
  const updatedByStem = new Map<string, { url: string; label: string }>();
  for (const slot of mediaSlots) {
    const p = urlPath(slot.originalUrl);
    const stem = mediaStem(p);
    if (!slotIdByPath.has(p)) slotIdByPath.set(p, slot.id);
    if (stem && !slotIdByStem.has(stem)) slotIdByStem.set(stem, slot.id);
    const item = mediaById.get(slot.id);
    if (!item || item.version <= 0) continue;
    const nextUrl = item.url ?? `/api/website-media/${item.id}?v=${item.version}`;
    updatedByPath.set(p, { url: nextUrl, label: item.label });
    if (stem) updatedByStem.set(stem, { url: nextUrl, label: item.label });
  }

  main.querySelectorAll<HTMLElement>("img, video, source, a[href]").forEach((el) => {
    if (el.tagName === "IMG" || el.tagName === "VIDEO") {
      const origSrc = el.dataset.kawadaOrigSrc ?? el.getAttribute("src") ?? el.querySelector("source")?.getAttribute("src") ?? "";
      const candidateUrls = [
        origSrc,
        el.tagName === "IMG" ? (el as HTMLImageElement).currentSrc : "",
        ...extractSrcsetUrls(el.dataset.kawadaOrigSrcset ?? el.getAttribute("srcset")),
        ...(el.parentElement?.tagName === "PICTURE"
          ? [...el.parentElement.querySelectorAll("source")].flatMap((s) =>
              extractSrcsetUrls(s.dataset.kawadaOrigSrcset ?? s.getAttribute("srcset")),
            )
          : []),
      ].filter(Boolean);
      const candidatePaths = candidateUrls.map(urlPath);
      const slotId =
        candidatePaths.map((p) => slotIdByPath.get(p)).find(Boolean) ??
        candidatePaths.map((p) => slotIdByStem.get(mediaStem(p))).find(Boolean);
      if (slotId) el.dataset.kawadaMediaId = slotId;
      const match =
        candidatePaths.map((p) => updatedByPath.get(p)).find(Boolean) ??
        candidatePaths.map((p) => updatedByStem.get(mediaStem(p))).find(Boolean);
      if (match) {
        if (!el.dataset.kawadaOrigSrc) {
          el.dataset.kawadaOrigSrc = origSrc;
          const origSrcset = el.getAttribute("srcset");
          if (origSrcset) el.dataset.kawadaOrigSrcset = origSrcset;
          const origAlt = el.getAttribute("alt");
          if (origAlt !== null) el.dataset.kawadaOrigAlt = origAlt;
        }
        if (el.getAttribute("src") !== match.url) {
          el.setAttribute("src", match.url);
          el.removeAttribute("srcset");
        }
        if (el.tagName === "IMG") {
          el.setAttribute("alt", match.label);
          el.parentElement
            ?.querySelectorAll("picture > source")
            .forEach((s) => s.removeAttribute("srcset"));
        }
      } else if (el.dataset.kawadaOrigSrc && el.getAttribute("src") !== el.dataset.kawadaOrigSrc) {
        el.setAttribute("src", el.dataset.kawadaOrigSrc);
        if (el.dataset.kawadaOrigSrcset) el.setAttribute("srcset", el.dataset.kawadaOrigSrcset);
        if (el.dataset.kawadaOrigAlt !== undefined) el.setAttribute("alt", el.dataset.kawadaOrigAlt);
      }
      if (el.tagName === "VIDEO") {
        const origPoster =
          el.dataset.kawadaOrigPoster ?? el.getAttribute("poster") ?? "";
        const posterMatch = origPoster
          ? updatedByPath.get(urlPath(origPoster))
          : undefined;
        if (posterMatch) {
          if (!el.dataset.kawadaOrigPoster) el.dataset.kawadaOrigPoster = origPoster;
          if (el.getAttribute("poster") !== posterMatch.url) {
            el.setAttribute("poster", posterMatch.url);
          }
        } else if (el.dataset.kawadaOrigPoster && el.getAttribute("poster") !== el.dataset.kawadaOrigPoster) {
          el.setAttribute("poster", el.dataset.kawadaOrigPoster);
        }
      }
    } else if (el.tagName === "SOURCE") {
      const origSrcset =
        el.dataset.kawadaOrigSrcset ?? el.getAttribute("srcset") ?? "";
      const firstUrl = origSrcset.split(",")[0]?.trim().split(" ")[0] ?? "";
      const match = firstUrl ? updatedByPath.get(urlPath(firstUrl)) : undefined;
      if (match) {
        if (!el.dataset.kawadaOrigSrcset) el.dataset.kawadaOrigSrcset = origSrcset;
        if (el.getAttribute("srcset") !== match.url) {
          el.setAttribute("srcset", match.url);
        }
      } else if (el.dataset.kawadaOrigSrcset && el.getAttribute("srcset") !== el.dataset.kawadaOrigSrcset) {
        el.setAttribute("srcset", el.dataset.kawadaOrigSrcset);
      }
    } else if (el.tagName === "A") {
      const origHref = el.dataset.kawadaOrigHref ?? el.getAttribute("href") ?? "";
      const match = origHref ? updatedByPath.get(urlPath(origHref)) : undefined;
      if (match) {
        if (!el.dataset.kawadaOrigHref) el.dataset.kawadaOrigHref = origHref;
        if (el.getAttribute("href") !== match.url) {
          el.setAttribute("href", match.url);
        }
      } else if (el.dataset.kawadaOrigHref && el.getAttribute("href") !== el.dataset.kawadaOrigHref) {
        el.setAttribute("href", el.dataset.kawadaOrigHref);
      }
    }
  });

  // 2. Patch copy fields
  const rowByPos = new Map(rows.map((r) => [r.position, r]));
  const baselineEntries = Object.entries(baseline)
    .map(([posStr, orig]) => [Number(posStr), orig] as const)
    .filter(([pos]) => !isFixedWebsiteText(page, pos))
    .sort(([a], [b]) => a - b);

  const groups = collectMainGroups(doc);
  const usedPositions = new Set<number>();

  // Pass A: preserve elements already tagged with a position
  for (const group of groups) {
    const tagTarget = group.blurReveal ?? group.owner;
    const posStr = tagTarget.dataset.kawadaPos;
    if (!posStr) continue;
    const pos = Number(posStr);
    const orig = baseline[posStr];
    if (orig === undefined) continue;
    usedPositions.add(pos);
    const row = rowByPos.get(pos);
    applyTextToGroup(doc, group, orig, row ? row.text : null);
  }

  // Pass B: match untagged groups by exact baseline or saved text in position order
  for (const group of groups) {
    const tagTarget = group.blurReveal ?? group.owner;
    if (tagTarget.dataset.kawadaPos) continue;
    const match = baselineEntries.find(([pos, orig]) => {
      if (usedPositions.has(pos)) return false;
      const saved = rowByPos.get(pos)?.text;
      return orig === group.text || (saved !== undefined && saved === group.text);
    });
    if (!match) continue;
    const [pos, orig] = match;
    usedPositions.add(pos);
    tagTarget.dataset.kawadaPos = String(pos);
    tagTarget.dataset.kawadaOrig = orig;
    const row = rowByPos.get(pos);
    applyTextToGroup(doc, group, orig, row ? row.text : null);
  }

  // Pass C: loose match (case/whitespace differences) for any remaining untagged groups
  for (const group of groups) {
    const tagTarget = group.blurReveal ?? group.owner;
    if (tagTarget.dataset.kawadaPos || !group.text) continue;
    const looseGroup = normLoose(group.text);
    const match = baselineEntries.find(([pos, orig]) => {
      if (usedPositions.has(pos)) return false;
      const saved = rowByPos.get(pos)?.text;
      return (
        normLoose(orig) === looseGroup ||
        (saved !== undefined && normLoose(saved) === looseGroup)
      );
    });
    if (!match) continue;
    const [pos, orig] = match;
    usedPositions.add(pos);
    tagTarget.dataset.kawadaPos = String(pos);
    tagTarget.dataset.kawadaOrig = orig;
    const row = rowByPos.get(pos);
    applyTextToGroup(doc, group, orig, row ? row.text : null);
  }
}
