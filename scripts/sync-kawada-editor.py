"""Sync the Kawada website editor templates, manifests, and DB migration from a static export.

Usage:
    /usr/bin/python3 scripts/sync-kawada-editor.py /Users/yxngsterx/Projects/kawada/out

Reads the Kawada static export read-only and writes only inside steez-dashboard:
  - public/kawada-preview/{page}-{lang}.txt (+ referenced CSS and font subsets)
  - lib/kawada-preview-text.json
  - lib/kawada-preview-media.json
  - prisma/migrations/20261210000000_sync_kawada_website_editor/migration.sql
"""

from copy import deepcopy
import json
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import urljoin

from bs4 import BeautifulSoup, NavigableString

ORIGIN = "https://kawada.steez.digital"
PAGES = [
    "home",
    "about-us",
    "products",
    "oem-odm",
    "innovation",
    "news",
    "contact-us",
    "catalogue",
    "privacy",
    "terms",
    "cookies",
]
LANGS = ["en", "zh", "es"]
OWNERS = "h1 h2 h3 h4 h5 h6 p li button a label option dt dd td th figcaption div section".split()

# Canonical section start positions (must match lib/kawada-sections.ts)
SECTIONS = {
    "home": [0, 4, 6, 12, 28, 36, 48, 51, 66, 80, 88, 96],
    "about-us": [0, 9, 12, 22, 35, 48, 63, 72],
    "products": [0, 2],
    "oem-odm": [0, 4, 17, 55, 69, 87, 103, 119, 135, 144, 155],
    "innovation": [0, 4, 9, 20, 29, 67, 78],
    "news": [0, 6, 14, 30, 35],
    "contact-us": [0, 4, 10, 24, 31, 36, 42, 50],
    "catalogue": [0, 3, 5],
    "privacy": [0, 3, 17, 25, 33, 41, 45],
    "terms": [0, 3, 13, 19, 23, 29, 33],
    "cookies": [0, 3, 11, 21, 29, 33, 37],
}


def section_for_position(page: str, pos: int) -> int:
    starts = SECTIONS[page]
    current = starts[0]
    for s in starts:
        if pos >= s:
            current = s
        else:
            break
    return current


def map_positions(page: str, lang: str, count: int) -> list[int]:
    """Map sequential extracted group indices to canonical cross-language positions."""
    if page == "home":
        if lang == "es":
            return list(range(count))  # 0..103
        if lang == "en":
            # en omits the illustration note at 79
            return [i if i < 79 else i + 1 for i in range(count)]
        if lang == "zh":
            # zh omits eyebrow at 0 and illustration note at 79
            positions = []
            for i in range(count):
                pos = i + 1
                if pos >= 79:
                    pos += 1
                positions.append(pos)
            return positions
    if page == "about-us":
        if lang == "zh":
            # zh merges en[25] into 24 and omits timeline intro at 50
            positions = []
            for i in range(count):
                pos = i
                if pos >= 25:
                    pos += 1
                if pos >= 50:
                    pos += 1
                positions.append(pos)
            return positions
        return list(range(count))
    if page == "innovation":
        if lang == "es":
            return list(range(count))  # 0..82
        # en and zh have 74 items; align sections with es so testing starts at 29:
        # 0..3 -> 0..3 (Overview)
        # 4..6 -> 4..6 (Suspended three-core)
        # 7..14 -> 9..16 (Central raised core: h2, p, p, toggle, patent, link, patent, link -> 9,10,11,13,16,17,18,19)
        # 15..19 -> 20,21,25,27,28 (Period underwear)
        # 20..73 -> 29..82 (Testing, Materials, Factory — exact 1:1 with es!)
        prefix_map = [
            0, 1, 2, 3,
            4, 5, 6,
            9, 10, 11, 13, 16, 17, 18, 19,
            20, 21, 25, 27, 28,
        ]
        if count == 74:
            return prefix_map + list(range(29, 29 + (count - 20)))
        return list(range(count))
    return list(range(count))


def clean_label(url: str, alt: str, lang: str) -> str:
    if alt and alt.strip():
        return " ".join(alt.strip().split())
    name = url.split("?")[0].rsplit("/", 1)[-1]
    stem = re.sub(r"\.[^.]+$", "", name)
    stem = re.sub(r"[-_]+", " ", stem).strip()
    if lang == "zh" and name.endswith(".pdf"):
        return "产品目录 PDF"
    return stem or name


def media_kind(url: str, tag: str) -> str:
    clean = url.split("?")[0].lower()
    if clean.endswith(".pdf"):
        return "document"
    if clean.endswith((".mp4", ".webm", ".mov")) or tag == "video":
        return "video"
    return "image"


def sql_escape(value: str) -> str:
    return value.replace("'", "''")


def nearest_section_for_node(page: str, node, soup) -> int:
    """Find the section start position for a media element based on surrounding data-copy nodes."""
    # Check inside parent section first
    sec = node.find_parent("section")
    if sec:
        first_copy = sec.find(attrs={"data-copy": True})
        if first_copy:
            return section_for_position(page, int(first_copy["data-copy"]))
    # Fallback: closest preceding data-copy in main
    prev = node.find_previous(attrs={"data-copy": True})
    if prev:
        return section_for_position(page, int(prev["data-copy"]))
    nxt = node.find_next(attrs={"data-copy": True})
    if nxt:
        return section_for_position(page, int(nxt["data-copy"]))
    return SECTIONS[page][0]


def main():
    if len(sys.argv) < 2:
        print("Usage: python3 scripts/sync-kawada-editor.py /path/to/kawada/out", file=sys.stderr)
        sys.exit(1)

    export = Path(sys.argv[1])
    if not export.is_dir():
        print(f"Export directory not found: {export}", file=sys.stderr)
        sys.exit(1)

    output = Path("public/kawada-preview")
    output.mkdir(exist_ok=True)
    chinese_chrome = json.loads(Path(__file__).with_name("kawada-preview-zh.json").read_text())

    styles: set[Path] = set()
    copy_rows: list[tuple[str, str, int, str]] = []
    copy_baseline: dict[str, dict[str, str]] = {}
    media_rows: list[tuple[str, str, int, str, str, str]] = []
    media_manifest: dict[str, list[list]] = {}
    missing_copy: dict[str, list[int]] = {}

    for page in PAGES:
        for lang in LANGS:
            file = export / lang / ("" if page == "home" else page) / "index.html"
            if not file.is_file():
                print(f"WARNING: missing {file}", file=sys.stderr)
                continue

            soup = BeautifulSoup(file.read_text(), "html.parser")

            # Strip active scripts, embeds, metadata, and shared animated footer stage
            for node in soup.select(
                "script,iframe,object,embed,template,noscript,base,meta,link:not([rel=stylesheet])"
            ):
                node.decompose()
            for footer_stage in soup.select(".kwf-shader-trigger"):
                footer_stage.decompose()
            for mask in soup.select('.pad-materials[aria-hidden="true"] > [data-active="false"]'):
                mask.decompose()

            # Normalize .blur-reveal spans so headings are visible and not duplicated
            for br in soup.select(".blur-reveal"):
                sr = br.select_one(".sr-only")
                if sr:
                    plain = soup.new_tag("span")
                    plain.string = sr.get_text()
                    br.replace_with(plain)

            # Rewrite stylesheet links to local preview copies
            for link in soup.select("link[rel=stylesheet]"):
                href = link.get("href", "")
                if href.startswith("/"):
                    sheet = export / href.lstrip("/")
                    if sheet.is_file():
                        styles.add(sheet)
                        link["href"] = "/kawada-preview/" + sheet.name

            # Extract text groups from <main>
            groups: list[tuple[object, list[NavigableString]]] = []
            for node in soup.main.find_all(string=True):
                if (
                    type(node) is not NavigableString
                    or not node.strip()
                    or node.find_parent(["svg", "style"])
                    or node.find_parent(hidden=True)
                ):
                    continue
                owner = node.find_parent(OWNERS)
                if not groups or groups[-1][0] is not owner:
                    groups.append((owner, []))
                groups[-1][1].append(node)

            positions = map_positions(page, lang, len(groups))
            page_entries: list[tuple[int, str]] = []

            for (owner, nodes), pos in zip(groups, positions):
                # Special handling for about-us milestone 6 (year + status badge)
                if page == "about-us" and pos == 61 and len(nodes) >= 2:
                    year_text = " ".join(str(nodes[0]).split())
                    status_text = " ".join("".join(str(n) for n in nodes[1:]).split())
                    span_year = soup.new_tag("span", attrs={"data-copy": "61"})
                    nodes[0].wrap(span_year)
                    for n in nodes[1:]:
                        span_status = soup.new_tag("span", attrs={"data-copy": "75"})
                        n.wrap(span_status)
                    page_entries.append((61, year_text))
                    page_entries.append((75, status_text))
                    continue

                # Preserve spaces between sibling text nodes in the same owner
                raw_parts = []
                for idx_n, n in enumerate(nodes):
                    s = str(n)
                    if idx_n > 0:
                        prev_sibling = n.parent.previous_sibling if n.parent != owner else n.previous_sibling
                        if isinstance(prev_sibling, NavigableString) and prev_sibling.strip() == "" and len(str(prev_sibling)) > 0:
                            raw_parts.append(" ")
                    raw_parts.append(s)
                text = " ".join("".join(raw_parts).split())
                for n in nodes:
                    span = soup.new_tag("span", attrs={"data-copy": str(pos)})
                    n.wrap(span)
                page_entries.append((pos, text))

            for pos, text in page_entries:
                copy_rows.append((page, lang, pos, text))
                copy_baseline.setdefault(f"{page}/{lang}", {})[str(pos)] = text

            # Page-specific inert preview enhancements
            if page == "catalogue":
                loading = soup.select_one('[class*="CatalogueReader_loading"], [class*="loading"]')
                full_size = soup.select_one('a[href*="/page-01.jpg"]')
                if loading and full_size:
                    photo = soup.new_tag(
                        "img",
                        src=full_size["href"],
                        alt=full_size.get_text(strip=True),
                    )
                    photo["style"] = "display:block;width:100%;height:100%;object-fit:contain"
                    loading.clear()
                    loading.append(photo)

            if lang == "zh":
                # Apply chrome translations only outside <main> so synced copy is untouched
                for node in soup.body.find_all(string=True):
                    if node.find_parent("main"):
                        continue
                    stripped = str(node).strip()
                    if stripped in chinese_chrome:
                        node.replace_with(str(node).replace(stripped, chinese_chrome[stripped]))

            if page == "oem-odm":
                style = soup.new_tag("style")
                style.string = """
                #walkthrough [role=tabpanel][aria-hidden=true] {display:none}
                #walkthrough [role=tabpanel][aria-hidden=false] > .grid > div {
                    opacity:1!important;visibility:visible!important;transition:none!important
                }
                """
                soup.head.append(style)
                stills = [
                    "step-01-1080.jpg",
                    "step-02-1080.jpg",
                    "nonwoven-unwind-rolls-level-v2.webp",
                    "step-04-1080.jpg",
                    "step-05-1080.jpg",
                    "inspection-pad-measurement-v1.webp",
                    "shipment-loading-v1.webp",
                ]
                for panel, still in zip(soup.select("#walkthrough [role=tabpanel]"), stills):
                    placeholder = panel.select_one('div.aspect-video[aria-hidden=true]')
                    if placeholder:
                        src = ("/videos/order-steps/" if still.endswith(".jpg") else "/images/factory/") + still
                        placeholder.attrs.pop("aria-hidden", None)
                        placeholder.append(
                            soup.new_tag(
                                "img",
                                src=src,
                                alt=panel.h3.get_text(strip=True) if panel.h3 else "",
                                attrs={"class": "size-full rounded-2xl object-cover", "loading": "lazy"},
                            )
                        )

            if page == "about-us":
                slot = soup.select_one("#made-in-heading span[aria-hidden=true]")
                photo = soup.select_one("#plants picture")
                if slot and photo:
                    slot.append(deepcopy(photo))

            # Collect media assets from <main> and rewrite URLs to ORIGIN
            page_media: list[tuple[int, str, str, str]] = []  # (section, kind, label, url)
            seen_media: dict[tuple[int, str], int] = {}

            def register_media(section: int, kind: str, label: str, url: str) -> int:
                key = (section, url)
                if key in seen_media:
                    return seen_media[key]
                idx = len(page_media)
                seen_media[key] = idx
                page_media.append((section, kind, label, url))
                return idx

            for node in soup.find_all(True):
                for attr in list(node.attrs):
                    if attr.startswith("on") or attr in (
                        "target",
                        "action",
                        "formaction",
                        "autofocus",
                        "contenteditable",
                        "srcdoc",
                        "download",
                    ):
                        del node[attr]
                for attr in ("src", "poster", "href"):
                    value = node.get(attr, "")
                    if value.startswith("/") and not value.startswith("/kawada-preview/"):
                        node[attr] = urljoin(ORIGIN, value)
                if "srcset" in node.attrs:
                    node["srcset"] = re.sub(
                        r"(?<=[ ,\"'])/(?!/)", ORIGIN + "/", " " + node["srcset"]
                    ).strip()
                if "style" in node.attrs:
                    node["style"] = re.sub(
                        r"url\((['\"]?)/(?!/)", r"url(\1" + ORIGIN + "/", node["style"]
                    )

                in_main = bool(node.find_parent("main"))
                if in_main and node.name in ("img", "video", "source", "a"):
                    sec = nearest_section_for_node(page, node, soup)
                    if node.name == "a":
                        href = node.get("href", "")
                        if href.startswith(ORIGIN) and ".pdf" in href.split("?")[0].lower():
                            idx = register_media(sec, "document", clean_label(href, node.get_text(strip=True), lang), href)
                            node["data-asset"] = str(idx)
                    elif node.name == "img":
                        src = node.get("src", "")
                        if src.startswith(ORIGIN):
                            idx = register_media(sec, "image", clean_label(src, node.get("alt", ""), lang), src)
                            node["data-asset"] = str(idx)
                    elif node.name == "video":
                        poster = node.get("poster", "")
                        src = node.get("src", "")
                        if poster.startswith(ORIGIN):
                            pidx = register_media(sec, "image", clean_label(poster, "", lang), poster)
                            node["data-poster"] = str(pidx)
                        if src.startswith(ORIGIN):
                            vidx = register_media(sec, "video", clean_label(src, "", lang), src)
                            node["data-asset"] = str(vidx)
                        elif poster.endswith(("hero-reel-hd.jpg", "hero-poster.jpg")):
                            film = poster.replace("hero-reel-hd.jpg", "hero-reel-hd.mp4").replace(
                                "hero-poster.jpg", "hero.mp4"
                            )
                            vidx = register_media(sec, "video", clean_label(film, "", lang), film)
                            node["data-asset"] = str(vidx)
                    elif node.name == "source" and node.parent and node.parent.name == "picture":
                        srcset = (node.get("srcset") or "").split(",")[0].strip().split(" ")[0]
                        if srcset.startswith(ORIGIN):
                            sidx = register_media(sec, "image", clean_label(srcset, "", lang), srcset)
                            node["data-picture-source"] = str(sidx)

                if node.name == "a":
                    node.attrs.pop("href", None)
                if node.name in ("input", "select", "textarea"):
                    node["disabled"] = ""
                if node.name == "video":
                    node.attrs.pop("autoplay", None)
                    node["preload"] = "none"

            # Add all 9 catalogue page images to catalogue media slots
            if page == "catalogue":
                first_page_img = soup.select_one('img[src*="page-01.jpg"]')
                if first_page_img:
                    base_url = first_page_img["src"]
                    slots = []
                    for page_num in range(1, 10):
                        p_url = base_url.replace("page-01.jpg", f"page-{page_num:02d}.jpg")
                        p_label = f"目录第 {page_num} 页" if lang == "zh" else (f"Página {page_num} del catálogo" if lang == "es" else f"Catalogue page {page_num}")
                        idx = register_media(5, "image", p_label, p_url)
                        slots.append(idx)
                    first_page_img["data-gallery-slots"] = " ".join(map(str, slots))

            # Add the 5 WebGL carousel card images to home section 6 and render a preview strip
            if page == "home":
                carousel_cards = [
                    ("pantyliners-clean.webp", {"en": "Carousel · Pantyliners", "zh": "轮播卡片 · 护垫", "es": "Carrusel · Protectores diarios"}),
                    ("period-pants-plinth-clean.webp", {"en": "Carousel · Period Pants", "zh": "轮播卡片 · 经期裤", "es": "Carrusel · Bragas menstruales"}),
                    ("sanitary-pads-clean.webp", {"en": "Carousel · Sanitary Pads", "zh": "轮播卡片 · 卫生巾", "es": "Carrusel · Compresas"}),
                    ("incontinence-pads-clean.webp", {"en": "Carousel · Incontinence Care", "zh": "轮播卡片 · 失禁护理", "es": "Carrusel · Incontinencia"}),
                    ("period-pants-linen-clean.webp", {"en": "Carousel · Period Pants Softness", "zh": "轮播卡片 · 经期裤细节", "es": "Carrusel · Bragas menstruales detalle"}),
                ]
                carousel_host = soup.select_one(".gc--home-products")
                strip = soup.new_tag("div", attrs={
                    "style": "position:relative;z-index:2;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:1rem;align-items:center;height:100%;padding:2rem 3rem;"
                }) if carousel_host else None
                for fname, labels_map in carousel_cards:
                    card_url = f"{ORIGIN}/images/home/lines/{fname}"
                    c_label = labels_map[lang]
                    c_idx = register_media(6, "image", c_label, card_url)
                    if strip is not None:
                        card_img = soup.new_tag("img", src=card_url, alt=c_label, attrs={
                            "data-asset": str(c_idx),
                            "loading": "lazy",
                            "style": "width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:1rem;box-shadow:0 12px 32px rgb(40 34 46 / 10%);background:#fff;",
                        })
                        strip.append(card_img)
                if carousel_host is not None and strip is not None:
                    canvas = carousel_host.select_one("canvas.gc__canvas")
                    if canvas:
                        canvas.decompose()
                    carousel_host.append(strip)

            viewport = soup.new_tag(
                "meta", attrs={"name": "viewport", "content": "width=device-width,initial-scale=1"}
            )
            soup.head.append(viewport)
            html_out = str(soup)
            (output / f"{page}-{lang}.txt").write_text(html_out)

            # Record media manifest & DB rows
            if page_media:
                media_manifest[f"{page}/{lang}"] = [[sec, url] for sec, _, _, url in page_media]
                for sec, kind, label, url in page_media:
                    media_rows.append((page, lang, sec, kind, label, url))

            # Verify every copy entry is present in the rendered preview HTML
            rendered = {int(p) for p in re.findall(r'data-copy="(\d+)"', html_out)}
            expected = {pos for pos, _ in page_entries}
            if missing := sorted(expected - rendered):
                missing_copy[f"{page}/{lang}"] = missing

    # Write manifests
    Path("lib/kawada-preview-text.json").write_text(
        json.dumps(missing_copy, ensure_ascii=False, indent=2) + "\n"
    )
    Path("lib/kawada-preview-media.json").write_text(
        json.dumps(media_manifest, ensure_ascii=False, indent=1) + "\n"
    )
    Path("lib/kawada-copy-baseline.json").write_text(
        json.dumps(copy_baseline, ensure_ascii=False, indent=1) + "\n"
    )

    # Copy active CSS and font subsets, and remove stale ones
    active_assets: set[str] = set()
    for sheet in sorted(styles):
        css = sheet.read_text()
        css = (
            css.replace("url(../media/", "url(/kawada-preview/")
            .replace("/_next/static/media/", "/kawada-preview/")
            .replace("url(/textures/", "url(" + ORIGIN + "/textures/")
        )
        (output / sheet.name).write_text(css)
        active_assets.add(sheet.name)

    for font in sorted((export / "_next/static/media").glob("*.woff2")):
        shutil.copyfile(font, output / font.name)
        active_assets.add(font.name)

    for existing in output.iterdir():
        if existing.suffix in (".css", ".woff2") and existing.name not in active_assets:
            existing.unlink()

    # Generate Prisma migration SQL only when --write-migration is passed
    if "--write-migration" in sys.argv:
        mig_dir = Path("prisma/migrations/20261210000000_sync_kawada_website_editor")
        mig_dir.mkdir(parents=True, exist_ok=True)
        sql_lines = [
            "-- Sync Kawada WebsiteCopy and WebsiteMedia with the live Kawada website export.",
            'DELETE FROM "WebsiteCopy" c USING "Tenant" t WHERE c."tenantId" = t.id AND t.slug = \'kawada\';',
            'INSERT INTO "WebsiteCopy" ("tenantId", page, language, position, text, version)',
            'SELECT t.id, v.page, v.language, v.position, v.text, 0 FROM "Tenant" t, (VALUES',
        ]
        copy_values = [
            f"('{sql_escape(page)}', '{sql_escape(lang)}', {pos}, '{sql_escape(text)}')"
            for page, lang, pos, text in copy_rows
        ]
        sql_lines.append(",\n".join(copy_values))
        sql_lines.append(') AS v(page, language, position, text) WHERE t.slug = \'kawada\';')
        sql_lines.append("")
        sql_lines.append(
            'DELETE FROM "WebsiteMedia" m USING "Tenant" t WHERE m."tenantId" = t.id AND t.slug = \'kawada\';'
        )
        sql_lines.append(
            'INSERT INTO "WebsiteMedia" (id, "tenantId", page, language, section, kind, label, url, version)'
        )
        sql_lines.append(
            'SELECT md5(t.id || \'/\' || v.page || \'/\' || v.language || \'/\' || v.section || \'/\' || v.url), '
            't.id, v.page, v.language, v.section, v.kind, v.label, v.url, 0 FROM "Tenant" t, (VALUES'
        )
        media_values = [
            f"('{sql_escape(page)}', '{sql_escape(lang)}', {sec}, '{sql_escape(kind)}', '{sql_escape(label)}', '{sql_escape(url)}')"
            for page, lang, sec, kind, label, url in media_rows
        ]
        sql_lines.append(",\n".join(media_values))
        sql_lines.append(
            ') AS v(page, language, section, kind, label, url) WHERE t.slug = \'kawada\' ON CONFLICT (id) DO NOTHING;'
        )
        sql_lines.append("")
        sql_lines.append(
            'UPDATE "Tenant" SET "websiteCopySyncedAt" = NOW(), "websiteCopyConflictCount" = 0, '
            '"websiteCopyUnmappedCount" = 0 WHERE slug = \'kawada\';'
        )
        (mig_dir / "migration.sql").write_text("\n".join(sql_lines) + "\n")

    print(
        f"Synced {len(copy_rows)} WebsiteCopy rows and {len(media_rows)} WebsiteMedia rows "
        f"across {len(PAGES)} pages x {len(LANGS)} languages. Missing preview slots: {len(missing_copy)}"
    )


if __name__ == "__main__":
    main()
