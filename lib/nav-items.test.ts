import { describe, expect, it } from "vitest";
import {
  desktopWorkspaceNav,
  isItemActive,
  isWebsiteNavItem,
  mobileWorkspaceNav,
} from "@/components/shell/nav-items";

describe("workspace navigation mobile vs desktop", () => {
  for (const tenant of ["komibright", "kawada"] as const) {
    for (const locale of ["en", "zh"] as const) {
      it(`hides Website and exposes Content on mobile for ${tenant} (${locale})`, () => {
        const mobile = mobileWorkspaceNav(tenant, locale);
        expect(mobile.some((item) => isWebsiteNavItem(item))).toBe(false);
        expect(mobile.some((item) => item.href === "/content")).toBe(true);
        expect(mobile.some((item) => item.href === "/products")).toBe(true);
      });

      it(`keeps Website and hides mobile-only Content on desktop for ${tenant} (${locale})`, () => {
        const desktop = desktopWorkspaceNav(tenant, locale);
        expect(desktop.some((item) => isWebsiteNavItem(item))).toBe(true);
        expect(desktop.some((item) => item.href === "/content")).toBe(false);
        expect(desktop.some((item) => item.href === "/products")).toBe(true);
      });
    }
  }

  it("marks mobile Content tab active on news, resources, company, and homepage routes", () => {
    const komibrightContent = mobileWorkspaceNav("komibright", "en").find(
      (item) => item.href === "/content",
    );
    expect(komibrightContent).toBeDefined();
    expect(isItemActive("/content", komibrightContent!)).toBe(true);
    expect(isItemActive("/news", komibrightContent!)).toBe(true);
    expect(isItemActive("/news/new", komibrightContent!)).toBe(true);
    expect(isItemActive("/resources", komibrightContent!)).toBe(true);
    expect(isItemActive("/company", komibrightContent!)).toBe(true);
    expect(isItemActive("/homepage", komibrightContent!)).toBe(true);
    expect(isItemActive("/products", komibrightContent!)).toBe(false);
  });

  it("keeps default catalog items for generic tenants without a Website tab", () => {
    const mobile = mobileWorkspaceNav("acme", "en");
    expect(mobile.some((item) => isWebsiteNavItem(item))).toBe(false);
    expect(mobile.some((item) => item.href === "/news")).toBe(true);
    expect(mobile.some((item) => item.href === "/products")).toBe(true);
  });
});
