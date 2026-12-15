export type AccountSummaries = {
  accountSummaries?: Array<{
    displayName?: string;
    propertySummaries?: Array<{ displayName?: string; property?: string }>;
  }>;
  nextPageToken?: string;
};

export async function listGa4Properties(
  fetchPage: (url: string) => Promise<AccountSummaries>,
) {
  const properties = new Map<string, { id: string; name: string; account: string }>();
  const seenTokens = new Set<string>();
  let token = "";
  do {
    const url = new URL("https://analyticsadmin.googleapis.com/v1beta/accountSummaries");
    url.searchParams.set("pageSize", "200");
    if (token) url.searchParams.set("pageToken", token);
    const page = await fetchPage(url.toString());
    for (const account of page.accountSummaries ?? []) {
      for (const property of account.propertySummaries ?? []) {
        const id = property.property?.match(/^properties\/(\d+)$/)?.[1];
        if (id) properties.set(id, {
          id,
          name: property.displayName ?? "GA4 property",
          account: account.displayName ?? "Google Analytics",
        });
      }
    }
    token = page.nextPageToken ?? "";
    if (token && seenTokens.has(token)) throw new Error("Google returned a repeated page token.");
    if (token) seenTokens.add(token);
  } while (token);
  return [...properties.values()];
}
