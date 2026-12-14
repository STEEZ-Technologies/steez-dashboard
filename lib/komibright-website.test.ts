import { describe, expect, it } from "vitest";
import { komibrightPageFromPath, komibrightSitePath } from "./komibright-website";

describe("Komibright website routes", () => {
  it("maps all six language homepages to their live paths", () => {
    expect(komibrightSitePath("home", "en")).toBe("/");
    for (const language of ["zh", "es", "fr", "it", "ja"]) {
      expect(komibrightSitePath("home", language)).toBe(`/${language}/`);
      expect(komibrightPageFromPath(`/${language}/`)).toEqual({ page: "home", language });
    }
  });

  it("maps page navigation without treating detail pages as editable", () => {
    expect(komibrightPageFromPath("/products/")).toEqual({ page: "products", language: "en" });
    expect(komibrightPageFromPath("/zh/information/")).toEqual({ page: "information", language: "zh" });
    expect(komibrightPageFromPath("/products/kb-c25r/")).toEqual({ page: "detail/products/kb-c25r", language: "en" });
    expect(komibrightSitePath("unknown", "en")).toBeNull();
  });
});
