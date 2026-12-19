import { describe, expect, it } from "vitest";
import { appendFlash, sanitizeContentReturn, withReturnTo } from "./content-return-url";

describe("content-return-url", () => {
  it("allows known content, section, and website editor return paths", () => {
    expect(sanitizeContentReturn("/content")).toBe("/content");
    expect(sanitizeContentReturn("/content?tab=news")).toBe("/content?tab=news");
    expect(sanitizeContentReturn("/content?tab=resources")).toBe("/content?tab=resources");
    expect(sanitizeContentReturn("/content?tab=company")).toBe("/content?tab=company");
    expect(sanitizeContentReturn("/content?tab=homepage")).toBe("/content?tab=homepage");
    expect(sanitizeContentReturn("/news")).toBe("/news");
    expect(sanitizeContentReturn("/website/komibright/news")).toBe("/website/komibright/news");
  });

  it("rejects arbitrary or external redirect targets", () => {
    expect(sanitizeContentReturn("https://evil.example")).toBeUndefined();
    expect(sanitizeContentReturn("//evil.example")).toBeUndefined();
    expect(sanitizeContentReturn("/content?tab=evil")).toBeUndefined();
    expect(sanitizeContentReturn("/settings")).toBeUndefined();
    expect(sanitizeContentReturn(null)).toBeUndefined();
    expect(sanitizeContentReturn(undefined)).toBeUndefined();
  });

  it("appends returnTo only when allowed", () => {
    expect(withReturnTo("/news/new", "/content?tab=news")).toBe(
      "/news/new?returnTo=%2Fcontent%3Ftab%3Dnews",
    );
    expect(withReturnTo("/news/new?foo=1", "/content?tab=news")).toBe(
      "/news/new?foo=1&returnTo=%2Fcontent%3Ftab%3Dnews",
    );
    expect(withReturnTo("/news/new", "https://evil.example")).toBe("/news/new");
    expect(withReturnTo("/news/new")).toBe("/news/new");
  });

  it("appends flash with the right query separator", () => {
    expect(appendFlash("/news", "Article created")).toBe("/news?flash=Article%20created");
    expect(appendFlash("/content?tab=news", "Article updated")).toBe(
      "/content?tab=news&flash=Article%20updated",
    );
  });
});
