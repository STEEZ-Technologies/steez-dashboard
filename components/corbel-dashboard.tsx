"use client";
/**
 * Corbel-inspired workspace shell, motion primitives, and KPI tiles for STEEZ.
 * Preserves Corbel's motion vocabulary (EXPO / IN_OUT / CALM), floating dock,
 * clip-path pill tabs, count-up numbers, and distinct animated KPI micro-charts.
 */

import Link from "next/link";
import Image from "next/image";
import kawadaLogo from "@/public/brand/kawada-logo-h144.webp";
import kawadaLogoLight from "@/public/brand/kawada-logo-h144-light.webp";
import { STEEZWordmark } from "@/components/shared/steez-wordmark";
import { usePathname, useRouter } from "next/navigation";
import { CommandPalette } from "@/components/shell/command-palette";
import { LanguageSwitcher } from "@/components/shell/language-switcher";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { signOutAction } from "@/app/(dashboard)/actions";
import {
  desktopWorkspaceNav,
  mobileWorkspaceNav,
  isItemActive,
} from "@/components/shell/nav-items";
import { useT } from "@/lib/i18n/provider";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ButtonHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  ArrowUp,
  Bell,
  CircleHelp,
  Info,
  LayoutGrid,
  LogOut,
  Moon,
  MoreHorizontal,
  Settings,
  Sun,
  Users,
  X,
} from "lucide-react";

/* ── motion vocabulary: fast arrival, long silky settle, zero overshoot ── */
export const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
export const CALM: [number, number, number, number] = [0.22, 1, 0.36, 1];

/* ── formatters ─────────────────────────────────────────────────────────── */
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const initialsOf = (name: string) =>
  name
    .replace(/&/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
const fillY = (v: number, max: number) =>
  (1 - Math.min(1, max > 0 ? v / max : 0)) * 100;

/* =========================================================================
   Styles: Corbel tokens per tenant palette + theme, glass tiles, ambient mesh
   ========================================================================= */
const STYLE = `
.cb{
  --cb-bg:#e6ecef;--cb-mesh-a:#bcd9f2;--cb-mesh-b:#bfe6d6;--cb-mesh-c:#f6cfc7;
  --cb-glass:rgba(255,255,255,.5);--cb-glass-2:rgba(255,255,255,.66);--cb-glass-3:rgba(255,255,255,.86);--cb-rim:rgba(255,255,255,.82);
  --cb-float:#fbfcfd;--cb-surface:#fbfcfd;--cb-surface-2:rgba(255,255,255,.55);
  --cb-well:rgba(20,32,42,.06);--cb-line:rgba(20,32,42,.09);--cb-line-2:rgba(20,32,42,.16);
  --cb-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 24px 48px -30px rgba(28,60,82,.3);
  --cb-shadow-lift:0 1px 2px rgba(20,32,42,.05),0 14px 30px -16px rgba(28,60,82,.3);
  --cb-shadow-pop:0 24px 60px -18px rgba(20,40,56,.34),0 2px 6px rgba(20,40,56,.08);
  --cb-text:#14202a;--cb-muted:#4c5a65;--cb-faint:#5f6d78;
  --cb-primary:#2a6f9a;--cb-primary-2:#8ec3ea;--cb-primary-ink:#1d5578;--cb-primary-soft:#d6e8f5;
  --cb-pill:#14202a;--cb-on-pill:#f3f7f8;--cb-dock:#14202a;--cb-on-dock:#f3f7f8;
  --cb-sky:#a9d2f1;--cb-mint:#a7e1ca;--cb-coral:#f6b4a3;--cb-lemon:#f1e08f;
  --cb-ocean:#1f4d6a;--cb-oc-1:#a9d2f1;--cb-oc-2:#a7e1ca;--cb-oc-3:#f1e08f;--cb-sat:1;
  --cb-c1:#2a6f9a;--cb-c2:#8ec3ea;--cb-c3:#2f9a7e;--cb-c4:#df7659;--cb-c5:#cf9426;
  --cb-up:#22735c;--cb-up-soft:#d5eee4;--cb-down:#b1412a;--cb-down-soft:#f8e1da;
  --cb-warn:#85580a;--cb-warn-soft:#f5ead2;--cb-sea:#1b6e78;--cb-sea-soft:#d3ecee;
  --background:var(--cb-bg);--foreground:var(--cb-text);--muted-foreground:var(--cb-muted);--border:var(--cb-line);--card:var(--cb-float);
  color-scheme:light;color:var(--cb-text);background:var(--cb-bg);
  font-family:var(--font-stack-text),var(--font-noto),var(--font-inter),system-ui,sans-serif;
  font-size:14px;font-weight:500;line-height:1.45;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;
}
.cb[data-theme="dark"]{
  --cb-bg:#0c1216;--cb-mesh-a:rgba(70,140,200,.32);--cb-mesh-b:rgba(46,160,128,.24);--cb-mesh-c:rgba(230,120,95,.15);
  --cb-glass:rgba(255,255,255,.05);--cb-glass-2:rgba(255,255,255,.085);--cb-glass-3:#1d272e;--cb-rim:rgba(255,255,255,.075);
  --cb-float:#1a242b;--cb-surface:#172129;--cb-surface-2:rgba(255,255,255,.06);
  --cb-well:rgba(255,255,255,.065);--cb-line:rgba(255,255,255,.085);--cb-line-2:rgba(255,255,255,.16);
  --cb-shadow:0 1px 0 rgba(255,255,255,.05) inset,0 24px 48px -30px rgba(0,0,0,.7);
  --cb-shadow-lift:0 1px 2px rgba(0,0,0,.3),0 14px 32px -16px rgba(0,0,0,.75);
  --cb-shadow-pop:0 24px 60px -18px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.08);
  --cb-text:#e8eef1;--cb-muted:#a7b3bb;--cb-faint:#8d9aa3;
  --cb-primary:#79b6e3;--cb-primary-2:#a9d2f1;--cb-primary-ink:#a9d2f1;--cb-primary-soft:rgba(121,182,227,.15);
  --cb-pill:#e8eef1;--cb-on-pill:#0f171c;--cb-dock:rgba(255,255,255,.08);--cb-on-dock:#e8eef1;--cb-ocean:#24597a;
  --cb-c1:#79b6e3;--cb-c2:#b8daf3;--cb-c3:#5fcaa8;--cb-c4:#f09a82;--cb-c5:#e7b552;
  --cb-up:#6fd3b0;--cb-up-soft:rgba(111,211,176,.13);--cb-down:#f2937c;--cb-down-soft:rgba(242,147,124,.13);
  --cb-warn:#e8bd62;--cb-warn-soft:rgba(232,189,98,.13);--cb-sea:#6ccbd3;--cb-sea-soft:rgba(108,203,211,.13);
  color-scheme:dark;
}
.cb[data-palette="mono"]{
  --cb-bg:#efefed;--cb-mesh-a:#e1e1de;--cb-mesh-b:#f9f9f7;--cb-mesh-c:#e6e6e3;
  --cb-glass:rgba(255,255,255,.64);--cb-glass-2:rgba(255,255,255,.78);--cb-glass-3:rgba(255,255,255,.94);--cb-rim:rgba(255,255,255,.92);
  --cb-float:#fcfcfb;--cb-surface:#fcfcfb;
  --cb-well:rgba(17,17,17,.06);--cb-line:rgba(17,17,17,.09);--cb-line-2:rgba(17,17,17,.17);
  --cb-shadow:0 1px 0 rgba(255,255,255,.8) inset,0 22px 44px -30px rgba(0,0,0,.22);
  --cb-text:#121212;--cb-muted:#4f4f4c;--cb-faint:#636360;
  --cb-primary:#121212;--cb-primary-2:#a3a39e;--cb-primary-ink:#121212;--cb-primary-soft:#e4e4e1;
  --cb-pill:#121212;--cb-on-pill:#f6f6f4;--cb-dock:#121212;--cb-on-dock:#f6f6f4;
  --cb-sky:#121212;--cb-mint:#ffffff;--cb-lemon:#e2e2de;--cb-coral:#d2d2cd;
  --cb-ocean:#121212;--cb-oc-1:#ffffff;--cb-oc-2:#8e8e89;--cb-oc-3:#cfcfca;
  --cb-c1:#121212;--cb-c2:#b4b4af;--cb-c3:#6a6a66;--cb-c4:#8e8e89;--cb-c5:#c8c8c3;
  --cb-sea:#3f3f3c;--cb-sea-soft:#e4e4e1;--cb-sat:0;
}
.cb[data-palette="mono"][data-theme="dark"]{
  --cb-bg:#0b0b0b;--cb-mesh-a:rgba(255,255,255,.05);--cb-mesh-b:rgba(255,255,255,.025);--cb-mesh-c:rgba(255,255,255,.035);
  --cb-glass:rgba(255,255,255,.045);--cb-glass-2:rgba(255,255,255,.08);--cb-glass-3:#202020;--cb-rim:rgba(255,255,255,.075);
  --cb-float:#1a1a1a;--cb-surface:#161616;
  --cb-well:rgba(255,255,255,.065);--cb-line:rgba(255,255,255,.085);--cb-line-2:rgba(255,255,255,.16);
  --cb-shadow:0 1px 0 rgba(255,255,255,.05) inset,0 24px 48px -30px rgba(0,0,0,.8);
  --cb-text:#ededeb;--cb-muted:#a9a9a5;--cb-faint:#8e8e8a;
  --cb-primary:#ededeb;--cb-primary-2:#6c6c68;--cb-primary-ink:#ffffff;--cb-primary-soft:rgba(255,255,255,.1);
  --cb-pill:#ededeb;--cb-on-pill:#111111;--cb-dock:rgba(255,255,255,.08);--cb-on-dock:#ededeb;
  --cb-sky:#f0f0ee;--cb-mint:#d6d6d2;--cb-lemon:#c2c2bd;--cb-coral:#ababa6;--cb-ocean:#222222;
  --cb-c1:#ededeb;--cb-c2:#6c6c68;--cb-c3:#a9a9a5;--cb-c4:#8e8e8a;--cb-c5:#c4c4bf;
  --cb-sea:#c4c4bf;--cb-sea-soft:rgba(255,255,255,.1);
}
/* Kawada brand palette on Corbel surfaces and data marks. */
.cb[data-palette="kawada"]{
  --cb-bg:#fcfbf8;--cb-mesh-a:rgba(137,82,190,.22);--cb-mesh-b:rgba(219,0,130,.13);--cb-mesh-c:rgba(232,196,104,.14);
  --cb-glass:rgba(250,245,255,.72);--cb-glass-2:rgba(250,245,255,.86);--cb-glass-3:#fff;--cb-rim:rgba(255,255,255,.85);
  --cb-float:#fff;--cb-surface:#fff;--cb-surface-2:rgba(250,245,255,.65);--cb-well:rgba(137,82,190,.08);--cb-line:rgba(74,38,112,.13);--cb-line-2:rgba(74,38,112,.22);
  --cb-shadow:0 1px 0 rgba(255,255,255,.85) inset,0 22px 44px -30px rgba(74,38,112,.3);
  --cb-text:#28222e;--cb-muted:#66615f;--cb-faint:#756c77;--cb-primary:#8952be;--cb-primary-2:#d0a5f5;--cb-primary-ink:#6c329c;--cb-primary-soft:#f1e9f9;
  --cb-pill:#4e2a78;--cb-on-pill:#fff;--cb-dock:#4e2a78;--cb-on-dock:#fff;
  --cb-sky:#e5cff6;--cb-mint:#f1c9df;--cb-lemon:#f7e9bd;--cb-coral:#e8ccef;
  --cb-ocean:#4e2a78;--cb-oc-1:#d0a5f5;--cb-oc-2:#f4a7d2;--cb-oc-3:#e8c468;
  --cb-c1:#db0082;--cb-c2:#8952be;--cb-c3:#274754;--cb-c4:#e8c468;--cb-c5:#f4a462;
  --cb-up:#5b8a65;--cb-up-soft:#e1f1e4;--cb-down:#ab4347;--cb-down-soft:#f9e1e3;--cb-warn:#805b14;--cb-warn-soft:#f7efd8;--cb-sea:#6d3d94;--cb-sea-soft:#eee0f8;
  --background:var(--cb-bg);--foreground:var(--cb-text);--card:var(--cb-float);--card-foreground:var(--cb-text);--popover:var(--cb-float);--popover-foreground:var(--cb-text);
  --primary:var(--cb-primary);--primary-foreground:#fff;--secondary:#eeece7;--secondary-foreground:#4e2a78;--muted:#f2f1ed;--muted-foreground:var(--cb-muted);
  --accent:#f0e6eb;--accent-foreground:#8a1053;--border:var(--cb-line);--input:#ccc7d0;--ring:#db0082;
}
.cb[data-palette="kawada"][data-theme="dark"]{
  --cb-bg:#1a1420;--cb-mesh-a:rgba(137,82,190,.25);--cb-mesh-b:rgba(219,0,130,.16);--cb-mesh-c:rgba(232,196,104,.1);
  --cb-glass:rgba(45,30,58,.72);--cb-glass-2:rgba(45,30,58,.88);--cb-glass-3:#332641;--cb-rim:rgba(255,255,255,.1);
  --cb-float:#261d2f;--cb-surface:#211a29;--cb-surface-2:rgba(255,255,255,.05);--cb-well:rgba(255,255,255,.065);--cb-line:rgba(208,165,245,.14);--cb-line-2:rgba(208,165,245,.22);
  --cb-shadow:0 1px 0 rgba(255,255,255,.05) inset,0 24px 48px -30px rgba(0,0,0,.8);
  --cb-text:#faf7fc;--cb-muted:#c1b2c8;--cb-faint:#ad9bb7;--cb-primary:#d0a5f5;--cb-primary-2:#f479ba;--cb-primary-ink:#ead2ff;--cb-primary-soft:rgba(208,165,245,.16);
  --cb-pill:#d0a5f5;--cb-on-pill:#24142f;--cb-dock:#332641;--cb-on-dock:#faf7fc;
  --cb-sky:#8e5cb5;--cb-mint:#9d497a;--cb-lemon:#9c8141;--cb-coral:#7a4b89;--cb-ocean:#332641;
  --cb-c1:#f479ba;--cb-c2:#c694ee;--cb-c3:#8ab9cc;--cb-c4:#e8c468;--cb-c5:#f4a462;
  --cb-up:#a6d9ac;--cb-up-soft:rgba(166,217,172,.12);--cb-down:#f598a4;--cb-down-soft:rgba(245,152,164,.13);--cb-warn:#e8c468;--cb-warn-soft:rgba(232,196,104,.13);--cb-sea:#c694ee;--cb-sea-soft:rgba(198,148,238,.15);
  --background:var(--cb-bg);--foreground:var(--cb-text);--card:var(--cb-float);--card-foreground:var(--cb-text);--popover:var(--cb-float);--popover-foreground:var(--cb-text);
  --primary:var(--cb-primary);--primary-foreground:#24142f;--secondary:#332641;--secondary-foreground:#e7cbff;--muted:#312739;--muted-foreground:var(--cb-muted);
  --accent:#45283e;--accent-foreground:#ffd4ea;--border:var(--cb-line);--input:#584662;--ring:#f479ba;
}
/* KomiBright: navy, water blue, and luminous pale blue from the live site. */
.cb[data-palette="komibright"]{
  --cb-bg:#f4f7fd;--cb-mesh-a:rgba(14,111,184,.22);--cb-mesh-b:rgba(116,184,228,.24);--cb-mesh-c:rgba(218,228,252,.78);
  --cb-glass:rgba(255,255,255,.62);--cb-glass-2:rgba(255,255,255,.80);--cb-glass-3:#fff;--cb-rim:rgba(255,255,255,.88);
  --cb-float:#fff;--cb-surface:#fff;--cb-surface-2:rgba(233,237,250,.64);--cb-well:rgba(1,0,72,.055);--cb-line:rgba(1,0,72,.10);--cb-line-2:rgba(1,0,72,.18);
  --cb-shadow:0 1px 0 rgba(255,255,255,.88) inset,0 22px 44px -28px rgba(1,0,72,.22);
  --cb-text:#010048;--cb-muted:#515d77;--cb-faint:#63708b;--cb-primary:#0e6fb8;--cb-primary-2:#8fc3ec;--cb-primary-ink:#075c9b;--cb-primary-soft:#e3f1fb;
  --cb-pill:#010048;--cb-on-pill:#fff;--cb-dock:#010048;--cb-on-dock:#fff;
  --cb-sky:#b9dafa;--cb-mint:#c9eaf0;--cb-lemon:#dde5fc;--cb-coral:#cfe0f7;
  --cb-ocean:#27265d;--cb-oc-1:#8fc3ec;--cb-oc-2:#d8eaf9;--cb-oc-3:#e9edfa;
  --cb-c1:#0e6fb8;--cb-c2:#27265d;--cb-c3:#1b8ea6;--cb-c4:#5396c8;--cb-c5:#8ba7cc;
  --cb-up:#1c7a60;--cb-up-soft:#d5eee4;--cb-down:#b1412a;--cb-down-soft:#f8e1da;--cb-warn:#85580a;--cb-warn-soft:#f5ead2;--cb-sea:#0e6fb8;--cb-sea-soft:#e3f1fb;
  --background:var(--cb-bg);--foreground:var(--cb-text);--card:var(--cb-float);--card-foreground:var(--cb-text);--popover:var(--cb-float);--popover-foreground:var(--cb-text);
  --primary:var(--cb-primary);--primary-foreground:#fff;--secondary:#e9edfa;--secondary-foreground:#010048;--muted:#eef2fa;--muted-foreground:var(--cb-muted);
  --accent:#e3f1fb;--accent-foreground:#064e85;--border:var(--cb-line);--input:#cbd5e7;--ring:#0e6fb8;
}
.cb[data-palette="komibright"][data-theme="dark"]{
  --cb-bg:#06071c;--cb-mesh-a:rgba(14,111,184,.32);--cb-mesh-b:rgba(82,168,216,.20);--cb-mesh-c:rgba(39,38,93,.34);
  --cb-glass:rgba(18,24,52,.72);--cb-glass-2:rgba(18,24,52,.88);--cb-glass-3:#1b2241;--cb-rim:rgba(143,195,236,.13);
  --cb-float:#11152e;--cb-surface:#0e1228;--cb-surface-2:rgba(255,255,255,.05);--cb-well:rgba(255,255,255,.065);--cb-line:rgba(143,195,236,.14);--cb-line-2:rgba(143,195,236,.23);
  --cb-shadow:0 1px 0 rgba(255,255,255,.05) inset,0 24px 48px -30px rgba(0,0,0,.8);
  --cb-text:#f7f9ff;--cb-muted:#acb9d3;--cb-faint:#94a4c2;--cb-primary:#8fc3ec;--cb-primary-2:#c3d8f2;--cb-primary-ink:#b9dafa;--cb-primary-soft:rgba(143,195,236,.16);
  --cb-pill:#8fc3ec;--cb-on-pill:#010048;--cb-dock:#172042;--cb-on-dock:#f7f9ff;
  --cb-sky:#5a8ebd;--cb-mint:#497fae;--cb-lemon:#67769b;--cb-coral:#7099bf;--cb-ocean:#17264c;
  --cb-c1:#8fc3ec;--cb-c2:#c3d8f2;--cb-c3:#5fd3d8;--cb-c4:#5396c8;--cb-c5:#a8bce1;
  --cb-up:#6fd3b0;--cb-up-soft:rgba(111,211,176,.13);--cb-down:#f2937c;--cb-down-soft:rgba(242,147,124,.13);--cb-warn:#e8bd62;--cb-warn-soft:rgba(232,189,98,.13);--cb-sea:#8fc3ec;--cb-sea-soft:rgba(143,195,236,.15);
  --background:var(--cb-bg);--foreground:var(--cb-text);--card:var(--cb-float);--card-foreground:var(--cb-text);--popover:var(--cb-float);--popover-foreground:var(--cb-text);
  --primary:var(--cb-primary);--primary-foreground:#010048;--secondary:#20274a;--secondary-foreground:#e9edfa;--muted:#1b2241;--muted-foreground:var(--cb-muted);
  --accent:#173b63;--accent-foreground:#d8efff;--border:var(--cb-line);--input:#455071;--ring:#8fc3ec;
}
@layer components{
.cb *,.cb *::before,.cb *::after{box-sizing:border-box}
.cb button{cursor:pointer}
.cb :focus-visible{outline:2px solid var(--cb-text);outline-offset:2px}
.cb ::selection{background:var(--cb-sky);color:#14202a}
.cb-muted{color:var(--cb-muted)}.cb-faint{color:var(--cb-faint)}
.cb-pane{position:relative;min-width:0;border-radius:22px;background:var(--cb-glass);box-shadow:inset 0 0 0 1px var(--cb-rim),var(--cb-shadow)}
.cb-float{background:var(--cb-float);box-shadow:var(--cb-shadow-pop),inset 0 0 0 1px var(--cb-line)}
.cb-well{background:var(--cb-well)}
.cb-delta{display:inline-flex;align-items:center;gap:2px;height:20px;padding:0 7px 0 5px;border-radius:999px;background:var(--cb-up-soft);color:var(--cb-up);font-size:11px;font-weight:700}
.cb-delta.is-down{background:var(--cb-down-soft);color:var(--cb-down)}
.cb-delta.is-down svg{transform:rotate(180deg)}
/* solid tiles: each tile re-points the tokens its contents read */
.cb-tile{
  --cb-text:#14202a;--cb-muted:rgba(20,32,42,.76);--cb-faint:rgba(20,32,42,.7);
  --cb-well:rgba(20,32,42,.08);--cb-line:rgba(20,32,42,.12);--cb-line-2:rgba(20,32,42,.2);
  --cb-surface:rgba(255,255,255,.7);--cb-up:#1b5e4a;--cb-up-soft:rgba(255,255,255,.55);--cb-down:#8f3220;--cb-down-soft:rgba(255,255,255,.55);
  --cb-primary:#14202a;--cb-primary-ink:#14202a;--cb-c1:#14202a;--cb-c2:rgba(20,32,42,.32);--cb-c3:#14202a;--cb-rim:rgba(255,255,255,.4);
  color:var(--cb-text);border-radius:22px;
}
.cb-sky{background:var(--cb-sky)}.cb-mint{background:var(--cb-mint)}.cb-lemon{background:var(--cb-lemon)}.cb-coral{background:var(--cb-coral)}
.cb[data-palette="mono"]:not([data-theme="dark"]) .cb-sky{
  --cb-text:#f3f7f8;--cb-muted:rgba(243,247,248,.78);--cb-faint:rgba(243,247,248,.7);
  --cb-well:rgba(255,255,255,.12);--cb-line:rgba(255,255,255,.14);--cb-line-2:rgba(255,255,255,.24);
  --cb-surface:var(--cb-ocean);--cb-up:#8fe3c4;--cb-up-soft:rgba(143,227,196,.16);--cb-down:#ffb3a1;--cb-down-soft:rgba(255,179,161,.16);
  --cb-primary:#f3f7f8;--cb-primary-ink:#f3f7f8;--cb-c1:var(--cb-oc-1);--cb-c2:var(--cb-oc-2);--cb-c3:var(--cb-oc-1);--cb-rim:rgba(255,255,255,.1);
  color:var(--cb-text);
}
/* Live KPI glass tiles: Kawada — 4 harmonious tinted-glass tones matching KomiBright */
.cb-live[data-palette="kawada"] .cb-pane,
.cb-live[data-palette="kawada"] .kawada-editor .bg-card{
  background:linear-gradient(135deg,rgba(255,255,255,.74),rgba(255,255,255,.34)),rgba(250,245,255,.55);
  border-color:rgba(255,255,255,.78);
  -webkit-backdrop-filter:blur(14px) saturate(150%);
  backdrop-filter:blur(14px) saturate(150%);
}
.cb-live[data-palette="kawada"] .cb-tile{
  --cb-text:#28222e;--cb-muted:#5c5166;--cb-faint:#72667a;
  --cb-well:rgba(74,38,112,.07);--cb-line-2:rgba(74,38,112,.15);
  --cb-primary:#8952be;--cb-primary-ink:#6c329c;--cb-c1:#8952be;--cb-c2:#c99ef2;--cb-c3:#db0082;
  --cb-up:#3b7a4f;--cb-up-soft:rgba(255,255,255,.72);--cb-down:#ab4347;--cb-down-soft:rgba(255,255,255,.72);
  color:var(--cb-text);
  border:1px solid rgba(255,255,255,.82);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.94),0 18px 36px -24px rgba(74,38,112,.25);
  -webkit-backdrop-filter:blur(18px) saturate(165%);
  backdrop-filter:blur(18px) saturate(165%);
}
.cb-live[data-palette="kawada"] .cb-tile.cb-sky{
  background:linear-gradient(145deg,rgba(229,207,246,.76),rgba(246,238,255,.58) 58%,rgba(255,255,255,.46));
}
.cb-live[data-palette="kawada"] .cb-tile.cb-mint{
  --cb-primary:#b81d74;--cb-c1:#b81d74;--cb-c2:#e89ec7;--cb-c3:#b81d74;
  background:linear-gradient(145deg,rgba(244,204,226,.72),rgba(253,240,247,.58) 58%,rgba(255,255,255,.46));
}
.cb-live[data-palette="kawada"] .cb-tile.cb-lemon{
  --cb-primary:#8c6318;--cb-c1:#8c6318;--cb-c2:#e3c173;--cb-c3:#8c6318;
  background:linear-gradient(145deg,rgba(247,233,189,.76),rgba(253,248,232,.58) 58%,rgba(255,255,255,.46));
}
.cb-live[data-palette="kawada"] .cb-tile.cb-coral{
  --cb-primary:#6c329c;--cb-c1:#6c329c;--cb-c2:#c99ef2;--cb-c3:#db0082;
  background:linear-gradient(145deg,rgba(232,204,239,.74),rgba(248,240,252,.58) 58%,rgba(255,255,255,.46));
}
.cb-live[data-palette="kawada"][data-theme="dark"] .cb-pane,
.cb-live[data-palette="kawada"][data-theme="dark"] .kawada-editor .bg-card{
  background:linear-gradient(135deg,rgba(255,255,255,.09),rgba(255,255,255,.025)),rgba(45,30,58,.54);
  border-color:rgba(208,165,245,.16);
}
.cb-live[data-palette="kawada"][data-theme="dark"] .cb-tile{
  --cb-text:#faf7fc;--cb-muted:#c8bad0;--cb-faint:#ad9bb7;
  --cb-well:rgba(255,255,255,.08);--cb-line-2:rgba(208,165,245,.22);
  --cb-primary:#d0a5f5;--cb-primary-ink:#ead2ff;--cb-c1:#d0a5f5;--cb-c2:#8952be;--cb-c3:#f479ba;
  --cb-up:#a6d9ac;--cb-up-soft:rgba(166,217,172,.15);--cb-down:#f598a4;--cb-down-soft:rgba(245,152,164,.15);
  border-color:rgba(208,165,245,.22);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 20px 40px -26px rgba(0,0,0,.6);
}
.cb-live[data-palette="kawada"][data-theme="dark"] .cb-tile.cb-sky{
  background:linear-gradient(145deg,rgba(116,66,168,.38),rgba(40,26,54,.54) 60%,rgba(137,82,190,.16));
}
.cb-live[data-palette="kawada"][data-theme="dark"] .cb-tile.cb-mint{
  --cb-c1:#f479ba;--cb-c2:#a34678;--cb-c3:#f479ba;
  background:linear-gradient(145deg,rgba(154,38,104,.34),rgba(40,26,54,.54) 60%,rgba(219,0,130,.14));
}
.cb-live[data-palette="kawada"][data-theme="dark"] .cb-tile.cb-lemon{
  --cb-c1:#e8c468;--cb-c2:#967b39;--cb-c3:#e8c468;
  background:linear-gradient(145deg,rgba(140,112,44,.34),rgba(40,26,54,.54) 60%,rgba(232,196,104,.13));
}
.cb-live[data-palette="kawada"][data-theme="dark"] .cb-tile.cb-coral{
  background:linear-gradient(145deg,rgba(104,54,142,.36),rgba(40,26,54,.54) 60%,rgba(208,165,245,.15));
}
/* Live KPI glass tiles: KomiBright — 4 harmonious tinted-glass tones */
.cb-live[data-palette="komibright"] .cb-pane,
.cb-live[data-palette="komibright"] .komibright-editor .bg-card{
  background:linear-gradient(135deg,rgba(255,255,255,.72),rgba(255,255,255,.32)),rgba(247,249,255,.52);
  border-color:rgba(255,255,255,.74);
  -webkit-backdrop-filter:blur(14px) saturate(150%);
  backdrop-filter:blur(14px) saturate(150%);
}
.cb-live[data-palette="komibright"] .cb-tile{
  --cb-text:#010048;--cb-muted:#4a5773;--cb-faint:#5f6d8a;
  --cb-well:rgba(1,0,72,.07);--cb-line-2:rgba(1,0,72,.14);
  --cb-primary:#0e6fb8;--cb-primary-ink:#075c9b;--cb-c1:#0e6fb8;--cb-c2:#7cb0d8;--cb-c3:#0e6fb8;
  --cb-up:#166c53;--cb-up-soft:rgba(255,255,255,.72);--cb-down:#9e3824;--cb-down-soft:rgba(255,255,255,.72);
  color:var(--cb-text);
  border:1px solid rgba(255,255,255,.82);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.94),0 18px 36px -24px rgba(1,0,72,.22);
  -webkit-backdrop-filter:blur(18px) saturate(165%);
  backdrop-filter:blur(18px) saturate(165%);
}
.cb-live[data-palette="komibright"] .cb-tile.cb-sky{
  background:linear-gradient(145deg,rgba(185,218,250,.72),rgba(235,245,255,.56) 58%,rgba(255,255,255,.45));
}
.cb-live[data-palette="komibright"] .cb-tile.cb-mint{
  --cb-primary:#0b7c86;--cb-c1:#0b7c86;--cb-c2:#6ec4cc;--cb-c3:#0b7c86;
  background:linear-gradient(145deg,rgba(196,236,240,.68),rgba(236,249,250,.56) 58%,rgba(255,255,255,.45));
}
.cb-live[data-palette="komibright"] .cb-tile.cb-lemon{
  --cb-primary:#2f4799;--cb-c1:#2f4799;--cb-c2:#8fa4e3;--cb-c3:#2f4799;
  background:linear-gradient(145deg,rgba(218,226,252,.76),rgba(241,244,255,.58) 58%,rgba(255,255,255,.46));
}
.cb-live[data-palette="komibright"] .cb-tile.cb-coral{
  --cb-primary:#0e6fb8;--cb-c1:#0e6fb8;--cb-c2:#8fc3ec;--cb-c3:#1b8ea6;
  background:linear-gradient(145deg,rgba(205,227,248,.72),rgba(240,247,255,.56) 58%,rgba(255,255,255,.46));
}
.cb-live[data-palette="komibright"][data-theme="dark"] .cb-pane,
.cb-live[data-palette="komibright"][data-theme="dark"] .komibright-editor .bg-card{
  background:linear-gradient(135deg,rgba(255,255,255,.09),rgba(255,255,255,.025)),rgba(18,24,52,.54);
  border-color:rgba(143,195,236,.16);
}
.cb-live[data-palette="komibright"][data-theme="dark"] .cb-tile{
  --cb-text:#f7f9ff;--cb-muted:#b5c3dd;--cb-faint:#94a4c2;
  --cb-well:rgba(255,255,255,.08);--cb-line-2:rgba(143,195,236,.22);
  --cb-primary:#8fc3ec;--cb-primary-ink:#b9dafa;--cb-c1:#8fc3ec;--cb-c2:#5388b8;--cb-c3:#70d2dc;
  --cb-up:#6fd3b0;--cb-up-soft:rgba(111,211,176,.16);--cb-down:#f2937c;--cb-down-soft:rgba(242,147,124,.16);
  border-color:rgba(143,195,236,.22);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 20px 40px -26px rgba(0,0,0,.6);
}
.cb-live[data-palette="komibright"][data-theme="dark"] .cb-tile.cb-sky{
  background:linear-gradient(145deg,rgba(32,96,158,.36),rgba(18,24,52,.52) 60%,rgba(14,111,184,.16));
}
.cb-live[data-palette="komibright"][data-theme="dark"] .cb-tile.cb-mint{
  --cb-c1:#6fd5dc;--cb-c2:#3d8d96;--cb-c3:#6fd5dc;
  background:linear-gradient(145deg,rgba(22,110,122,.34),rgba(18,24,52,.52) 60%,rgba(95,211,216,.14));
}
.cb-live[data-palette="komibright"][data-theme="dark"] .cb-tile.cb-lemon{
  --cb-c1:#9db2f2;--cb-c2:#5366a8;--cb-c3:#9db2f2;
  background:linear-gradient(145deg,rgba(56,70,140,.38),rgba(18,24,52,.52) 60%,rgba(143,164,227,.14));
}
.cb-live[data-palette="komibright"][data-theme="dark"] .cb-tile.cb-coral{
  background:linear-gradient(145deg,rgba(38,84,138,.36),rgba(18,24,52,.52) 60%,rgba(143,195,236,.15));
}
/* ambient mesh */
.cb-mesh i{position:absolute;border-radius:50%;filter:blur(60px);opacity:.95;will-change:transform}
.cb-mesh i:nth-child(1){width:62vmax;height:62vmax;left:-18vmax;top:-24vmax;background:radial-gradient(closest-side,var(--cb-mesh-a),transparent);animation:cb-drift-a 26s ease-in-out infinite alternate}
.cb-mesh i:nth-child(2){width:70vmax;height:70vmax;right:-24vmax;bottom:-30vmax;background:radial-gradient(closest-side,var(--cb-mesh-b),transparent);animation:cb-drift-b 32s ease-in-out infinite alternate}
.cb-mesh i:nth-child(3){width:46vmax;height:46vmax;right:8vmax;top:-16vmax;background:radial-gradient(closest-side,var(--cb-mesh-c),transparent);animation:cb-drift-c 22s ease-in-out infinite alternate}
@keyframes cb-drift-a{to{transform:translate3d(8vmax,6vmax,0) scale(1.08)}}
@keyframes cb-drift-b{to{transform:translate3d(-7vmax,-5vmax,0) scale(1.1)}}
@keyframes cb-drift-c{to{transform:translate3d(-6vmax,7vmax,0) scale(.92)}}
/* dock */
.cb-dock-btn{position:relative;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;opacity:.74;transition:opacity .2s,background-color .2s,transform .18s}
.cb-dock-btn:hover,.cb-dock-btn:focus-visible,.cb-dock-btn[aria-current="page"],.cb-dock-btn[aria-expanded="true"]{opacity:1;background:rgba(255,255,255,.14)}
.cb-dock-btn:active{transform:scale(.94)}
.cb-dock-btn:focus-visible{outline-color:var(--cb-on-dock)}
.cb-dock-btn[aria-current="page"]::after{content:'';position:absolute;right:3px;top:50%;width:5px;height:5px;margin-top:-2.5px;border-radius:50%;background:var(--cb-mint)}
.cb[data-palette="mono"]:not([data-theme="dark"]) .cb-dock-btn[aria-current="page"]::after{background:#fff}
.cb-tipr{position:absolute;left:calc(100% + 14px);top:50%;translate:0 -50%;padding:6px 10px;border-radius:10px;background:var(--cb-float);color:var(--cb-text);box-shadow:var(--cb-shadow-pop);font-size:12.5px;font-weight:600;white-space:nowrap;pointer-events:none;opacity:0;transform:translateX(-4px);transition:opacity .18s,transform .18s cubic-bezier(.16,1,.3,1)}
.cb-dock-btn:hover .cb-tipr,.cb-dock-btn:focus-visible .cb-tipr{opacity:1;transform:translateX(0)}
@media (max-width:1023.98px){
  .cb-dock-btn[aria-current="page"]::after{right:auto;left:50%;top:auto;bottom:3px;margin:0 0 0 -2.5px}
  .cb-tipr{display:none}
}
.cb-noscroll{scrollbar-width:none}.cb-noscroll::-webkit-scrollbar{display:none}
.cb-pill-glass-active{background:var(--cb-glass-3);color:var(--cb-text)}
.cb[data-theme="dark"] .cb-pill-glass-active{background:#283a68;color:#ffffff}
@media (prefers-reduced-motion:reduce){.cb-mesh i{animation:none}}
}
::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}
`;

/* =========================================================================
   Shared Motion Primitives
   ========================================================================= */
function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4.5 3.5h15v4.2h-4.6v4.4h-4.4v4.4H6.6v4h-2.1z" fill="currentColor" />
    </svg>
  );
}

/** Smooth count-up number using motion/react. */
export function CorbelCount({
  value,
  format = num,
  duration = 1.15,
  delay = 0,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => format(v));
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { duration, delay, ease: [0.33, 1, 0.68, 1] });
    return () => c.stop();
  }, [value, duration, delay, reduce, mv]);
  return <motion.span className={className}>{text}</motion.span>;
}

/** A card or section landing in reading order: gentle rise, subtle scale, EXPO settle. */
export function CorbelLand({
  i = 0,
  className = "",
  children,
  as = "section",
  label,
}: {
  i?: number;
  className?: string;
  children: ReactNode;
  as?: "section" | "div";
  label?: string;
}) {
  const Comp = as === "section" ? motion.section : motion.div;
  return (
    <Comp
      aria-label={label}
      className={className}
      initial={{ opacity: 0, y: 20, scale: 0.988 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.78, ease: EXPO, delay: 0.08 + i * 0.065 }}
    >
      {children}
    </Comp>
  );
}

/** Equal-column segmented control: the pill glides smoothly on X. */
export function CorbelSegmented<T extends string>({
  items,
  value,
  onChange,
  label,
  small = false,
  tabs = false,
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  small?: boolean;
  tabs?: boolean;
}) {
  const i = Math.max(0, items.findIndex((x) => x.id === value));
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (i + (e.key === "ArrowRight" ? 1 : items.length - 1)) % items.length;
    const next = items[n];
    if (!next) return;
    onChange(next.id);
    const btn = e.currentTarget.querySelectorAll("button")[n];
    btn?.focus();
  };
  return (
    <div
      role={tabs ? "tablist" : "group"}
      aria-label={label}
      onKeyDown={onKey}
      className="cb-well relative inline-grid auto-cols-fr grid-flow-col rounded-full p-[3px]"
    >
      <span
        className="pointer-events-none absolute inset-y-[3px] left-[3px]"
        style={{ width: `calc((100% - 6px) / ${items.length})` }}
        aria-hidden="true"
      >
        <motion.span
          className="block h-full rounded-full bg-[var(--cb-glass-3)] shadow-[0_2px_8px_rgba(20,40,56,.1)] [.cb[data-theme=dark]_&]:bg-white/15"
          initial={false}
          animate={{ x: `${i * 100}%` }}
          transition={{ duration: 0.48, ease: EXPO }}
        />
      </span>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button
            key={it.id}
            type="button"
            role={tabs ? "tab" : undefined}
            aria-selected={tabs ? on : undefined}
            aria-pressed={tabs ? undefined : on}
            tabIndex={tabs && !on ? -1 : 0}
            onClick={() => onChange(it.id)}
            className={`relative z-[1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors ${small ? "h-7 px-[11px] text-xs" : "h-8 px-3.5 text-[12.5px]"} ${on ? "text-[var(--cb-text)]" : "cb-muted hover:text-[var(--cb-text)]"}`}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

/** Letters ride up out of a per-word mask. */
export function RiseTitle({ text }: { text: string }) {
  const words = text.split(" ");
  let n = 0;
  return (
    <h1
      aria-label={text}
      className="max-w-full pr-[0.06em] text-[34px] font-semibold leading-[1.04] tracking-[-0.03em] sm:text-[40px] lg:text-[clamp(40px,3.2vw,54px)]"
    >
      {words.map((w, wi) => (
        <span key={`${text}-${wi}`} aria-hidden="true">
          <span className="inline-block overflow-hidden px-[0.07em] py-[0.08em] align-top -mx-[0.07em] -my-[0.08em]">
            {[...w].map((c, ci) => {
              const d = Math.min(n++ * 0.018, 0.35);
              return (
                <motion.span
                  key={ci}
                  className="inline-block"
                  initial={{ y: "110%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.72, ease: EXPO, delay: d }}
                >
                  {c}
                </motion.span>
              );
            })}
          </span>
          {wi < words.length - 1 ? " " : null}
        </span>
      ))}
    </h1>
  );
}

/* ── Two-edge clip-path PillTabs ────────────────────────────────────────── */
interface PillItem<T extends string> {
  id: T;
  label: string;
  count?: number;
  attrs?: ButtonHTMLAttributes<HTMLButtonElement>;
}

export function PillTabs<T extends string>({
  items,
  value,
  onSelect,
  onHover,
  label,
  variant,
}: {
  items: PillItem<T>[];
  value: T | null;
  onSelect: (v: T) => void;
  onHover?: (v: T) => void;
  label: string;
  variant: "ink" | "glass";
}) {
  const track = useRef<HTMLDivElement>(null);
  const l = useMotionValue(0);
  const r = useMotionValue(0);
  const t = useMotionValue(0);
  const b = useMotionValue(0);
  const op = useMotionValue(0);
  const clip = useMotionValue("inset(0px 100% 0px 0px round 999px)");
  const prev = useRef<[number, number] | null>(null);
  const reduce = useReducedMotion();

  const syncClip = useCallback(() => {
    clip.set(
      `inset(${t.get()}px ${r.get()}px ${b.get()}px ${l.get()}px round 999px)`,
    );
  }, [clip, l, r, t, b]);

  useEffect(() => {
    const u1 = l.on("change", syncClip);
    const u2 = r.on("change", syncClip);
    const u3 = t.on("change", syncClip);
    const u4 = b.on("change", syncClip);
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [l, r, t, b, syncClip]);

  const place = useCallback(
    (animated: boolean) => {
      const box = track.current;
      if (!box) return;
      const el = value
        ? box.querySelector<HTMLElement>(`[data-tab="${CSS.escape(value)}"]`)
        : null;
      if (!el || !el.offsetWidth) {
        animate(op, 0, { duration: 0.2 });
        prev.current = null;
        return;
      }
      const W = box.scrollWidth;
      const H = box.offsetHeight;
      const L0 = el.offsetLeft;
      const R0 = W - (el.offsetLeft + el.offsetWidth);
      t.set(el.offsetTop);
      b.set(H - (el.offsetTop + el.offsetHeight));
      const p = prev.current;
      prev.current = [L0, R0];
      if (!animated || reduce || !p) {
        l.set(L0);
        r.set(R0);
        syncClip();
        op.set(1);
        return;
      }
      op.set(1);
      const right = L0 > p[0];
      animate(l, L0, {
        duration: right ? 0.55 : 0.36,
        ease: right ? IN_OUT : CALM,
      });
      animate(r, R0, {
        duration: right ? 0.36 : 0.55,
        ease: right ? CALM : IN_OUT,
      });
    },
    [value, reduce, l, r, t, b, op, syncClip],
  );

  useLayoutEffect(() => {
    place(true);
  }, [place]);

  useEffect(() => {
    const box = track.current;
    if (!box) return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(box);
    const raf = requestAnimationFrame(() => place(false));
    document.fonts?.ready.then(() => place(false)).catch(() => {});
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [place]);

  const ink = variant === "ink";
  const labelRow = (copy: boolean) =>
    items.map((it) => {
      const on = it.id === value;
      const inner = (
        <>
          {it.label}
          {it.count ? (
            <span
              className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-4 ${copy ? (ink ? "bg-white/20 [.cb[data-theme=dark]_&]:bg-black/15" : "cb-well") : "cb-well"}`}
            >
              {it.count}
            </span>
          ) : null}
        </>
      );
      const cls = `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold ${ink ? "px-4 py-2.5 text-[13.5px]" : "px-[15px] py-2 text-[13.5px]"}`;
      return copy ? (
        <span key={it.id} className={cls}>
          {inner}
        </span>
      ) : (
        <button
          key={it.id}
          type="button"
          data-tab={it.id}
          aria-current={on ? "page" : undefined}
          {...it.attrs}
          onClick={() => onSelect(it.id)}
          onMouseEnter={() => onHover?.(it.id)}
          onFocus={() => onHover?.(it.id)}
          className={`${cls} relative z-[1] transition-colors ${ink ? (on ? "" : "hover:bg-[var(--cb-well)]") : on ? "" : "cb-muted hover:text-[var(--cb-text)]"}`}
        >
          {inner}
        </button>
      );
    });

  return (
    <nav
      aria-label={label}
      className={`cb-noscroll min-w-0 max-w-full overflow-x-auto rounded-full ${ink ? "bg-[var(--cb-glass)] shadow-[inset_0_0_0_1px_var(--cb-rim)] backdrop-blur-md" : "bg-[var(--cb-glass)] shadow-[inset_0_0_0_1px_var(--cb-rim),var(--cb-shadow)] backdrop-blur-md"}`}
    >
      <div ref={track} className="relative flex w-max gap-0.5 p-1">
        {labelRow(false)}
        <motion.span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-[2] flex gap-0.5 p-1 ${ink ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "cb-pill-glass-active"}`}
          style={{ clipPath: clip, opacity: op }}
        >
          {labelRow(true)}
        </motion.span>
      </div>
    </nav>
  );
}

/* =========================================================================
   KPI Tiles & Signature Micro-Visualizations
   ========================================================================= */
function Delta({ v, points = false }: { v: number; points?: boolean }) {
  const down = v < 0;
  const txt = points
    ? `${Math.abs(v * 100).toFixed(1)} pt`
    : `${Math.abs(v * 100).toFixed(1)}%`;
  return (
    <span className={`cb-delta ${down ? "is-down" : ""}`}>
      <ArrowUp size={12} strokeWidth={2.4} aria-hidden="true" />
      <span className="sr-only">{down ? "down " : "up "}</span>
      {txt}
    </span>
  );
}

function InfoDot({ text }: { text: string }) {
  return (
    <span
      className="cb-faint inline-grid place-items-center rounded-full"
      tabIndex={0}
      role="note"
      aria-label={text}
      title={text}
    >
      <Info size={14} aria-hidden="true" />
    </span>
  );
}

function MiniBars({ values, delay }: { values: number[]; delay: number }) {
  const pts = values.length > 0 ? values.slice(-5) : [1, 2, 3, 2, 4];
  const max = Math.max(...pts, 1);
  return (
    <span className="flex h-[42px] items-stretch gap-[5px]">
      {pts.map((v, i) => (
        <span
          key={i}
          className="cb-well relative w-[11px] overflow-hidden rounded-[5px]"
        >
          <motion.span
            className="absolute inset-0 rounded-[5px]"
            style={{
              background:
                i === pts.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)",
            }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(Math.max(v, max * 0.14) * 0.92, max)}%` }}
            transition={{ duration: 0.95, ease: EXPO, delay: delay + i * 0.065 }}
          />
        </span>
      ))}
    </span>
  );
}

function MiniSpark({ values, delay }: { values: number[]; delay: number }) {
  const id = useId().replace(/:/g, "");
  const pts = values.length >= 2 ? values.slice(-8) : [2, 3, 2.5, 4, 3.6, 5, 4.8, 6];
  const lo = Math.min(...pts) * 0.9;
  const hi = Math.max(...pts, lo + 1);
  const xy = pts.map(
    (v, i) =>
      [4 + i * (76 / Math.max(pts.length - 1, 1)), 34 - ((v - lo) / (hi - lo)) * 28] as const,
  );
  const line = xy
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const end = xy[xy.length - 1] ?? [80, 20];
  return (
    <svg viewBox="0 0 84 40" className="h-10 w-[84px] overflow-visible">
      <defs>
        <linearGradient id={`${id}g`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--cb-c1)", stopOpacity: 0.3 }} />
          <stop offset="1" style={{ stopColor: "var(--cb-c1)", stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <motion.path
        d={`${line} L80 40 L4 40 Z`}
        fill={`url(#${id}g)`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.75, delay: delay + 0.45 }}
      />
      <motion.path
        d={line}
        fill="none"
        stroke="var(--cb-c1)"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.15, ease: IN_OUT, delay }}
      />
      <motion.circle
        cx={end[0]}
        cy={end[1]}
        r={3.2}
        fill="var(--cb-surface)"
        stroke="var(--cb-c1)"
        strokeWidth={2.2}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.45, ease: CALM, delay: delay + 0.95 }}
      />
    </svg>
  );
}

function MiniEqualiser({ values, delay }: { values: number[]; delay: number }) {
  const raw = values.length >= 4 ? values.slice(-10) : [0.35, 0.52, 0.46, 0.64, 0.58, 0.76, 0.62, 0.84, 0.72, 0.92];
  const max = Math.max(...raw, 1);
  return (
    <span className="flex h-[42px] items-stretch gap-[3px]">
      {raw.map((v, i) => (
        <span
          key={i}
          className="cb-well relative w-[5px] overflow-hidden rounded-[3px]"
        >
          <motion.span
            className="absolute inset-0 rounded-[3px]"
            style={{
              background:
                i === raw.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)",
            }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(Math.max(v, max * 0.16), max)}%` }}
            transition={{ duration: 0.85, ease: EXPO, delay: delay + i * 0.035 }}
          />
        </span>
      ))}
    </span>
  );
}

function MiniRing({ share, delay }: { share: number; delay: number }) {
  const clamped = Math.max(0, Math.min(1, share));
  return (
    <span className="relative h-[46px] w-[46px]">
      <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
        <circle
          cx="22"
          cy="22"
          r="17"
          fill="none"
          strokeWidth={5}
          stroke="var(--cb-well)"
        />
        <motion.circle
          cx="22"
          cy="22"
          r="17"
          fill="none"
          strokeWidth={5}
          stroke="var(--cb-c3)"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: clamped }}
          transition={{ duration: 1.25, ease: IN_OUT, delay }}
        />
      </svg>
      <b className="absolute inset-0 grid place-items-center text-[10.5px] font-semibold">
        <CorbelCount
          value={clamped * 100}
          format={(n) => `${Math.round(n)}%`}
          duration={1.25}
          delay={delay}
        />
      </b>
    </span>
  );
}

function KpiTile({
  i,
  tone,
  label,
  tip,
  value,
  format,
  delta,
  points,
  more,
  onMore,
  children,
  featured = false,
}: {
  i: number;
  tone: "sky" | "mint" | "lemon" | "coral";
  label: string;
  tip: string;
  value: number;
  format: (n: number) => string;
  delta: number | null;
  points?: boolean;
  more: string;
  onMore: () => void;
  children: ReactNode;
  featured?: boolean;
}) {
  const { locale } = useT();
  const zh = locale === "zh";
  return (
    <motion.article
      className={`cb-tile cb-${tone} grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5 ${featured ? "min-h-40 sm:min-h-44" : ""}`}
      initial={{ opacity: 0, y: 18, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.65, ease: EXPO, delay: 0.12 + i * 0.07 }}
      whileHover={{ y: -3, transition: { duration: 0.35, ease: CALM } }}
    >
      <h2 className="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">
        {label} <InfoDot text={tip} />
      </h2>
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-2">
          <p className="whitespace-nowrap text-[28px] font-semibold leading-[1.08] tracking-[-0.03em] max-sm:text-[22px]">
            <CorbelCount
              value={value}
              format={format}
              duration={1.15}
              delay={0.22 + i * 0.06}
            />
          </p>
          <p className="cb-faint flex flex-wrap items-center gap-1.5 text-[12.5px]">
            {delta !== null ? (
              <>
                <Delta v={delta} points={points} />
                <span className="max-sm:hidden">{zh ? "较上期" : "vs prior period"}</span>
              </>
            ) : (
              <span className="opacity-65">—</span>
            )}
          </p>
        </div>
        <div
          className="flex h-11 w-[84px] flex-none items-end justify-end max-sm:hidden"
          aria-hidden="true"
        >
          {children}
        </div>
      </div>
      <button
        type="button"
        onClick={onMore}
        className="cb-muted inline-flex w-full items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-left text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] transition-colors hover:text-[var(--cb-text)] hover:decoration-current max-sm:text-xs"
      >
        {more}
      </button>
    </motion.article>
  );
}

export function CorbelKpis({
  pageViews,
  productViews,
  productClicks,
  ctr,
  labels,
  sparks,
  featured = false,
}: {
  pageViews: { value: number; delta: number | null };
  productViews: { value: number; delta: number | null };
  productClicks: { value: number; delta: number | null };
  ctr: { value: number; delta: number | null };
  labels: {
    pageViews: string;
    productViews: string;
    productClicks: string;
    ctr: string;
  };
  sparks: {
    pageViews: number[];
    productViews: number[];
    productClicks: number[];
  };
  featured?: boolean;
}) {
  const router = useRouter();
  const { locale } = useT();
  const zh = locale === "zh";
  const go = (href: string) => {
    router.push(href);
  };

  return (
    <section
      aria-label={zh ? "核心指标" : "Key figures"}
      className="mb-4 grid grid-cols-2 gap-3.5 lg:grid-cols-4"
    >
      <KpiTile
        i={0}
        tone="sky"
        label={labels.pageViews}
        tip={labels.pageViews}
        value={pageViews.value}
        format={num}
        delta={pageViews.delta === null ? null : pageViews.delta / 100}
        more={zh ? "查看流量" : "Explore traffic"}
        onMore={() => go("/")}
        featured={featured}
      >
        <MiniBars values={sparks.pageViews} delay={0.32} />
      </KpiTile>

      <KpiTile
        i={1}
        tone="mint"
        label={labels.productViews}
        tip={labels.productViews}
        value={productViews.value}
        format={num}
        delta={productViews.delta === null ? null : productViews.delta / 100}
        more={zh ? "查看产品" : "See products"}
        onMore={() => go("/products")}
        featured={featured}
      >
        <MiniSpark values={sparks.productViews} delay={0.38} />
      </KpiTile>

      <KpiTile
        i={2}
        tone="lemon"
        label={labels.productClicks}
        tip={labels.productClicks}
        value={productClicks.value}
        format={num}
        delta={productClicks.delta === null ? null : productClicks.delta / 100}
        more={zh ? "查看产品" : "See products"}
        onMore={() => go("/products")}
        featured={featured}
      >
        <MiniEqualiser values={sparks.productClicks} delay={0.44} />
      </KpiTile>

      <KpiTile
        i={3}
        tone="coral"
        label={labels.ctr}
        tip={labels.ctr}
        value={ctr.value}
        format={(n: number) => `${n.toFixed(1)}%`}
        delta={ctr.delta === null ? null : ctr.delta / 100}
        points
        more={zh ? "查看分析" : "Explore analytics"}
        onMore={() => go("/")}
        featured={featured}
      >
        <MiniRing share={Math.min(1, ctr.value / 100)} delay={0.48} />
      </KpiTile>
    </section>
  );
}

/** Corbel-style summary stat strip for sub-pages (Enquiries, Products, etc.). */
export function CorbelStatStrip({
  stats,
  label = "Summary figures",
}: {
  stats: { label: string; value: number; meta?: string; format?: "number" | "percent" }[];
  label?: string;
}) {
  const cols =
    stats.length === 3
      ? "grid-cols-1 sm:grid-cols-3"
      : "grid-cols-2 xl:grid-cols-4";
  return (
    <section aria-label={label} className={`mb-4 grid gap-3.5 ${cols}`}>
      {stats.map((s, i) => (
        <motion.div
          key={s.label}
          className={`${i === 0 ? "cb-tile cb-sky" : "cb-pane"} grid min-w-0 content-start gap-1.5 rounded-[22px] px-5 py-[18px] max-sm:p-4`}
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.65, ease: EXPO, delay: 0.08 + i * 0.065 }}
          whileHover={{ y: -2, transition: { duration: 0.3, ease: CALM } }}
        >
          <p className="cb-muted text-[12.5px] font-semibold">{s.label}</p>
          <p className="text-[28px] font-semibold leading-[1.08] tracking-[-0.03em] max-sm:text-[22px]">
            <CorbelCount
              value={s.value}
              format={
                s.format === "percent"
                  ? (n) => `${Math.round(n)}%`
                  : num
              }
              duration={1.05}
              delay={0.18 + i * 0.05}
            />
          </p>
          <p
            className="cb-faint h-[18px] truncate text-[12.5px] leading-[18px]"
            aria-hidden={!s.meta || undefined}
          >
            {s.meta ?? ""}
          </p>
        </motion.div>
      ))}
    </section>
  );
}

/* =========================================================================
   STEEZ Corbel Workspace Shell
   ========================================================================= */
export function CorbelWorkspace({
  children,
  tenantName,
  tenantSlug,
  ownerName,
  role,
  locale,
  isSuperAdmin,
  isPlatformWorkspace,
  newLeadCount,
}: {
  children: ReactNode;
  tenantName: string;
  tenantSlug: string;
  ownerName: string;
  role: string;
  locale: string;
  isSuperAdmin: boolean;
  isPlatformWorkspace: boolean;
  newLeadCount: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const reduce = useReducedMotion();
  const [menu, setMenu] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [profileOpen]);
  const [dark, setDark] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [exitingFrom, setExitingFrom] = useState<string | null>(null);
  const exitTimer = useRef<number | null>(null);
  const isExiting = exitingFrom === pathname;
  const optimisticHref = isPending || isExiting ? pendingHref : null;

  useEffect(() => {
    return () => {
      if (exitTimer.current !== null) window.clearTimeout(exitTimer.current);
    };
  }, []);

  useEffect(() => {
    const update = () =>
      setDark(document.documentElement.classList.contains("dark"));
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  const toggleThemeFromDock = useCallback(
    (btn: HTMLElement | null) => {
      const nextDark = !dark;
      const flip = () => {
        document.documentElement.classList.toggle("dark", nextDark);
        localStorage.setItem("theme", nextDark ? "dark" : "light");
        setDark(nextDark);
      };
      const doc = document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void> };
      };
      if (!doc.startViewTransition || reduce || !btn) {
        flip();
        return;
      }
      const r = btn.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const end = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );
      doc
        .startViewTransition(flip)
        .ready.then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${end}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 580,
              easing: "cubic-bezier(.65,0,.35,1)",
              pseudoElement: "::view-transition-new(root)",
            },
          );
        })
        .catch(() => {});
    },
    [dark, reduce],
  );

  const filterVisible = useCallback(
    (items: ReturnType<typeof desktopWorkspaceNav>) =>
      items.filter(
        (item) =>
          item.inSidebar !== false &&
          (!item.superAdminOnly || isSuperAdmin) &&
          (!isPlatformWorkspace ||
            item.group === "Workspace" ||
            item.group === "Platform"),
      ),
    [isSuperAdmin, isPlatformWorkspace],
  );

  const nav = useMemo(
    () => filterVisible(desktopWorkspaceNav(tenantSlug, locale)),
    [filterVisible, tenantSlug, locale],
  );
  const mobileNav = useMemo(
    () => filterVisible(mobileWorkspaceNav(tenantSlug, locale)),
    [filterVisible, tenantSlug, locale],
  );

  // Upper pill bar holds primary content pages only; Settings & Help live in the left dock.
  const primaryNav = useMemo(
    () => nav.filter((item) => item.group !== "Workspace"),
    [nav],
  );
  const workspaceTools = useMemo(
    () => nav.filter((item) => item.group === "Workspace"),
    [nav],
  );

  // Warm RSC payloads for all primary tabs & dock tools so switching pages is instant.
  useEffect(() => {
    const seen = new Set<string>();
    for (const item of [...nav, ...mobileNav]) {
      if (seen.has(item.href)) continue;
      seen.add(item.href);
      router.prefetch(item.href);
    }
  }, [nav, mobileNav, router]);

  const navigateTo = useCallback(
    (href: string) => {
      if (href === pathname) return;
      if (exitTimer.current !== null) {
        window.clearTimeout(exitTimer.current);
        exitTimer.current = null;
      }
      router.prefetch(href);
      setPendingHref(href);
      if (reduce) {
        startTransition(() => {
          router.push(href);
        });
        return;
      }
      setExitingFrom(pathname);
      exitTimer.current = window.setTimeout(() => {
        exitTimer.current = null;
        startTransition(() => {
          router.push(href);
        });
      }, 170);
    },
    [pathname, router, reduce],
  );

  const activePrimary =
    optimisticHref !== null
      ? primaryNav.find((item) => item.href === optimisticHref) ?? null
      : primaryNav.find((item) => isItemActive(pathname, item)) ?? null;

  const palette =
    tenantSlug === "kawada"
      ? "kawada"
      : tenantSlug === "komibright"
        ? "komibright"
        : "mono";

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="cb cb-live relative isolate min-h-dvh w-full min-w-0 overflow-x-clip"
        data-tenant={tenantSlug}
        data-palette={palette}
        data-theme={dark ? "dark" : "light"}
      >
        <style>{STYLE}</style>
        <AnimatePresence>
          {isPending && (
            <motion.div
              aria-hidden="true"
              className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] origin-left bg-[var(--cb-primary)]"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 0.85, opacity: 1 }}
              exit={{ scaleX: 1, opacity: 0, transition: { duration: 0.2 } }}
              transition={{
                scaleX: { duration: 1.4, ease: EXPO, delay: 0.12 },
                opacity: { duration: 0.18, delay: 0.12 },
              }}
            />
          )}
        </AnimatePresence>
        <div
          className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden"
          aria-hidden="true"
        >
          <i />
          <i />
          <i />
        </div>

        <div className="relative flex w-full flex-col">
          {/* Floating dock: workspace utilities on desktop left rail; primary shortcuts + More on mobile */}
          <div className="pointer-events-none fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center lg:inset-x-auto lg:bottom-0 lg:left-5 lg:top-0 lg:items-center">
            <motion.nav
              aria-label="Workspace and tools"
              className="pointer-events-auto relative flex gap-1 rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-18px_rgba(10,20,30,.5)] lg:flex-col lg:p-2 [.cb[data-theme=dark]_&]:shadow-[inset_0_0_0_1px_var(--cb-line),0_20px_40px_-18px_rgba(0,0,0,.6)] [.cb[data-theme=dark]_&]:backdrop-blur-[18px]"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, ease: EXPO, delay: 0.08 }}
            >
              {/* Mobile-only primary shortcuts (hidden on lg+ where the top pill bar lives) */}
              <button
                type="button"
                onClick={() => navigateTo("/")}
                aria-label={locale === "zh" ? "概览" : "Overview"}
                aria-current={pathname === "/" ? "page" : undefined}
                className="cb-dock-btn lg:hidden"
              >
                <LayoutGrid size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigateTo("/leads")}
                aria-label={
                  newLeadCount > 0
                    ? locale === "zh"
                      ? `询盘，${newLeadCount} 条新消息`
                      : `Enquiries, ${newLeadCount} new`
                    : locale === "zh"
                      ? "询盘"
                      : "Enquiries"
                }
                aria-current={pathname.startsWith("/leads") ? "page" : undefined}
                className="cb-dock-btn lg:hidden"
              >
                <Bell size={18} aria-hidden="true" />
                {newLeadCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 h-[18px] min-w-[18px] rounded-full bg-[var(--cb-coral)] px-[5px] text-center text-[10.5px] font-bold leading-[18px] text-[#14202a]">
                    {newLeadCount}
                  </span>
                )}
              </button>
              <span
                className="mx-1 my-2.5 w-px bg-white/15 lg:hidden"
                aria-hidden="true"
              />

              {/* Desktop workspace tools (Settings, Help) — never duplicated in the top bar */}
              {workspaceTools.map((tool) => {
                const isSettings = tool.href === "/settings";
                const Icon = isSettings ? Settings : CircleHelp;
                const on =
                  optimisticHref !== null
                    ? optimisticHref === tool.href
                    : isItemActive(pathname, tool);
                return (
                  <button
                    key={tool.href}
                    type="button"
                    onClick={() => navigateTo(tool.href)}
                    onMouseEnter={() => router.prefetch(tool.href)}
                    aria-label={tool.label}
                    aria-current={on ? "page" : undefined}
                    className={`cb-dock-btn ${isSettings ? "" : "max-lg:hidden"}`}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <span className="cb-tipr">{tool.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                className="cb-dock-btn lg:hidden"
                onClick={() => setMenu((o) => !o)}
                aria-label={locale === "zh" ? "更多页面" : "More pages"}
                aria-expanded={menu}
              >
                <MoreHorizontal size={18} aria-hidden="true" />
              </button>

              <span
                className="mx-1 my-2.5 w-px bg-white/15 max-lg:hidden lg:mx-2.5 lg:my-1 lg:h-px lg:w-auto"
                aria-hidden="true"
              />

              <button
                type="button"
                className="cb-dock-btn max-lg:hidden"
                onClick={(e) => toggleThemeFromDock(e.currentTarget)}
                aria-label={
                  dark
                    ? locale === "zh"
                      ? "切换到浅色主题"
                      : "Switch to light theme"
                    : locale === "zh"
                      ? "切换到深色主题"
                      : "Switch to dark theme"
                }
              >
                <motion.span
                  key={dark ? "sun" : "moon"}
                  className="inline-flex"
                  initial={{ opacity: 0, scale: 0.78, rotate: dark ? 20 : -20 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  transition={{ duration: 0.35, ease: CALM }}
                >
                  {dark ? (
                    <Sun size={18} aria-hidden="true" />
                  ) : (
                    <Moon size={18} aria-hidden="true" />
                  )}
                </motion.span>
                <span className="cb-tipr">{locale === "zh" ? "主题" : "Theme"}</span>
              </button>

              <button
                type="button"
                className="cb-dock-btn"
                onClick={() => signOutAction(tenantSlug)}
                aria-label={locale === "zh" ? "退出登录" : "Sign out"}
              >
                <LogOut size={17} aria-hidden="true" />
                <span className="cb-tipr">{locale === "zh" ? "退出登录" : "Sign out"}</span>
              </button>
            </motion.nav>
          </div>

          {/* Top bar */}
          <motion.header
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: EXPO }}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 px-4 pb-3 pt-4 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-5 lg:pb-5 lg:pl-[104px] lg:pr-7 lg:pt-[22px]"
          >
            <Link
              href="/"
              className="inline-flex min-w-0 items-center gap-2.5 rounded-[14px] text-left"
              aria-label={`${tenantName}: dashboard`}
            >
              {tenantSlug === "kawada" ? (
                <>
                  <STEEZWordmark size={18} color="var(--cb-text)" />
                  <span className="cb-muted text-sm" aria-hidden="true">
                    ×
                  </span>
                  <Image
                    src={kawadaLogo}
                    alt="Kawada"
                    unoptimized
                    className="h-8 w-auto dark:hidden"
                  />
                  <Image
                    src={kawadaLogoLight}
                    alt="Kawada"
                    unoptimized
                    className="hidden h-8 w-auto dark:block"
                  />
                </>
              ) : tenantSlug === "komibright" ? (
                <>
                  <STEEZWordmark size={18} color="var(--cb-text)" />
                  <span className="cb-muted text-sm" aria-hidden="true">
                    ×
                  </span>
                  <Image
                    src="/brand/komibright-logo.svg"
                    alt="KomiBright"
                    width={48}
                    height={18}
                    unoptimized
                    className="h-[18px] w-auto dark:hidden"
                  />
                  <Image
                    src="/brand/komibright-logo-dark.svg"
                    alt="KomiBright"
                    width={48}
                    height={18}
                    unoptimized
                    className="hidden h-[18px] w-auto dark:block"
                  />
                </>
              ) : (
                <>
                  <span className="grid h-10 w-10 flex-none place-items-center rounded-[13px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)]">
                    <Logo className="h-5 w-5" />
                  </span>
                  <span className="grid min-w-0 leading-[1.2]">
                    <b className="truncate text-[17px] font-bold tracking-[-0.02em] max-md:text-[15px]">
                      {tenantName}
                    </b>
                    <small className="cb-muted whitespace-nowrap text-xs max-xl:hidden">
                      STEEZ workspace
                    </small>
                  </span>
                </>
              )}
            </Link>

            <div
              className={`relative hidden min-w-0 justify-self-center lg:block ${tenantSlug === "komibright" ? "w-fit max-w-full" : ""}`}
            >
              <PillTabs<string>
                variant="ink"
                label="Primary"
                value={activePrimary?.href ?? null}
                onSelect={navigateTo}
                onHover={(href) => router.prefetch(href)}
                items={primaryNav.map((item) => ({
                  id: item.href,
                  label: item.label,
                  count: item.href === "/leads" ? newLeadCount : undefined,
                }))}
              />
            </div>

            <div className="flex items-center gap-2.5 justify-self-end">
              <CommandPalette tenantSlug={tenantSlug} />
              <LanguageSwitcher />
              <div className="lg:hidden">
                <ThemeToggle />
              </div>
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((o) => !o)}
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  aria-label="Account menu"
                  title={`${ownerName} · ${role}`}
                  className="grid h-11 w-11 place-items-center rounded-full bg-[var(--cb-glass-2)] p-0.5 shadow-[inset_0_0_0_1px_var(--cb-rim)] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97]"
                >
                  <span className="grid h-full w-full place-items-center rounded-full bg-[var(--cb-pill)] text-[11px] font-bold text-[var(--cb-on-pill)]">
                    {initialsOf(ownerName)}
                  </span>
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      role="menu"
                      aria-label="Account"
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      transition={{ duration: 0.22, ease: EXPO }}
                      className="cb-float absolute right-0 top-[calc(100%+10px)] z-50 w-64 overflow-hidden rounded-[22px] p-2"
                    >
                      <div className="flex items-center gap-3 rounded-2xl bg-[var(--cb-well)] px-3 py-2.5">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--cb-pill)] text-[11px] font-bold text-[var(--cb-on-pill)]">
                          {initialsOf(ownerName)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold leading-tight">{ownerName}</p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-muted-foreground">
                            <span className="truncate">{tenantName}</span>
                            <span>·</span>
                            <span className="shrink-0 capitalize">
                              {locale === "zh"
                                ? role === "OWNER"
                                  ? "管理员"
                                  : "编辑"
                                : role.toLowerCase()}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="mt-1.5 grid gap-0.5">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProfileOpen(false);
                            navigateTo("/settings");
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium transition-colors hover:bg-[var(--cb-well)]"
                        >
                          <Settings size={15} className="text-muted-foreground" aria-hidden="true" />
                          {locale === "zh" ? "设置" : "Settings"}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProfileOpen(false);
                            navigateTo("/team");
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium transition-colors hover:bg-[var(--cb-well)]"
                        >
                          <Users size={15} className="text-muted-foreground" aria-hidden="true" />
                          {locale === "zh" ? "团队" : "Team"}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProfileOpen(false);
                            navigateTo("/help");
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium transition-colors hover:bg-[var(--cb-well)]"
                        >
                          <CircleHelp size={15} className="text-muted-foreground" aria-hidden="true" />
                          {locale === "zh" ? "帮助" : "Help"}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={(e) => {
                            toggleThemeFromDock(e.currentTarget);
                            setProfileOpen(false);
                          }}
                          className="flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium transition-colors hover:bg-[var(--cb-well)]"
                        >
                          <span className="flex items-center gap-2.5">
                            {dark ? (
                              <Sun size={15} className="text-muted-foreground" aria-hidden="true" />
                            ) : (
                              <Moon size={15} className="text-muted-foreground" aria-hidden="true" />
                            )}
                            {dark
                              ? locale === "zh"
                                ? "浅色模式"
                                : "Light mode"
                              : locale === "zh"
                                ? "深色模式"
                                : "Dark mode"}
                          </span>
                        </button>
                      </div>

                      <div className="my-1.5 h-px bg-[var(--cb-line)]" />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileOpen(false);
                          signOutAction(tenantSlug);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] font-medium text-[var(--cb-down)] transition-colors hover:bg-[var(--cb-down-soft)]"
                      >
                        <LogOut size={15} aria-hidden="true" />
                        {locale === "zh" ? "退出登录" : "Sign out"}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.header>

          {/* Main content: smooth exit fade-up before route commit, then smooth EXPO glide-in */}
          <main className="cb-live-main min-w-0 px-4 pb-[120px] sm:px-6 lg:pb-10 lg:pl-[104px] lg:pr-7">
            <motion.div
              key={pathname.split("/")[1] || "overview"}
              className="cb-route-content min-w-0"
              initial={{ opacity: 0, y: 14, scale: 0.992 }}
              animate={
                isExiting
                  ? { opacity: 0, y: -10, scale: 0.992 }
                  : isPending
                    ? { opacity: 0.35, y: -6, scale: 0.995 }
                    : { opacity: 1, y: 0, scale: 1 }
              }
              transition={
                isExiting
                  ? { duration: 0.17, ease: [0.4, 0, 1, 1] }
                  : { duration: 0.45, ease: EXPO }
              }
            >
              {children}
            </motion.div>
          </main>
        </div>

        {/* Mobile More drawer with smooth AnimatePresence */}
        <AnimatePresence>
          {menu && (
            <motion.div
              className="cb-live-menu-backdrop lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              onClick={() => setMenu(false)}
            >
              <motion.nav
                className="cb-live-menu"
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ duration: 0.42, ease: EXPO }}
                onClick={(e) => e.stopPropagation()}
                aria-label="All pages"
              >
                <button
                  type="button"
                  className="self-end rounded-full p-2 hover:bg-[var(--cb-well)]"
                  onClick={() => setMenu(false)}
                  aria-label="Close menu"
                >
                  <X size={20} />
                </button>
                {mobileNav.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenu(false)}
                      className={isItemActive(pathname, item) ? "is-active" : ""}
                    >
                      <item.icon size={18} />
                      {item.label}
                    </Link>
                  ))}
              </motion.nav>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
