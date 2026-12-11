import { describe, expect, it } from "vitest";
import { isKawadaLivePath, isKawadaPagePath } from "./kawada-live-paths";

describe("kawada-live-paths", () => {
  it("matches Kawada locale pages and static asset prefixes", () => {
    expect(isKawadaLivePath("/en")).toBe(true);
    expect(isKawadaLivePath("/en/")).toBe(true);
    expect(isKawadaLivePath("/zh/about-us/")).toBe(true);
    expect(isKawadaLivePath("/es/oem-odm")).toBe(true);
    expect(isKawadaLivePath("/images/home/hero-pad-neutral-660.webp")).toBe(true);
    expect(isKawadaLivePath("/_next/static/chunks/main.js")).toBe(true);
    expect(isKawadaLivePath("/files/kawada-catalog.pdf")).toBe(true);
  });

  it("rejects dashboard routes and unrelated paths", () => {
    expect(isKawadaLivePath("/")).toBe(false);
    expect(isKawadaLivePath("/website/home")).toBe(false);
    expect(isKawadaLivePath("/products")).toBe(false);
    expect(isKawadaLivePath("/login")).toBe(false);
    expect(isKawadaLivePath("/api/website-media")).toBe(false);
  });

  it("identifies Kawada page paths separately from assets", () => {
    expect(isKawadaPagePath("/en")).toBe(true);
    expect(isKawadaPagePath("/zh/innovation")).toBe(true);
    expect(isKawadaPagePath("/images/home/hero.webp")).toBe(false);
  });
});
