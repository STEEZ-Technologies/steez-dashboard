import { describe, expect, it } from "vitest";
import { listGa4Properties } from "./google-ga4-properties";

describe("listGa4Properties", () => {
  it("reads every page and returns unique numeric property IDs", async () => {
    const urls: URL[] = [];
    const properties = await listGa4Properties(async (url) => {
      const parsed = new URL(url);
      urls.push(parsed);
      if (!parsed.searchParams.has("pageToken")) return {
        accountSummaries: [{ displayName: "KomiBright", propertySummaries: [
          { property: "properties/123456", displayName: "Website" },
          { property: "invalid" },
        ] }],
        nextPageToken: "next page",
      };
      return { accountSummaries: [{ propertySummaries: [
        { property: "properties/123456", displayName: "Website" },
        { property: "properties/789012", displayName: "Shop" },
      ] }] };
    });
    expect(urls[0].searchParams.get("pageSize")).toBe("200");
    expect(urls[1].searchParams.get("pageToken")).toBe("next page");
    expect(properties.map((property) => property.id)).toEqual(["123456", "789012"]);
  });

  it("returns an empty list when Google returns no accounts", async () => {
    expect(await listGa4Properties(async () => ({}))).toEqual([]);
  });

  it("stops if Google repeats a page token", async () => {
    await expect(listGa4Properties(async () => ({ nextPageToken: "repeat" })))
      .rejects.toThrow("repeated page token");
  });
});
