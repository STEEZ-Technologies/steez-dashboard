const ALLOWED_RETURN_PATHS = new Set([
  "/content",
  "/content?tab=news",
  "/content?tab=resources",
  "/content?tab=company",
  "/content?tab=homepage",
  "/news",
  "/resources",
  "/company",
  "/homepage",
  "/website/komibright/news",
  "/website/komibright/information",
]);

export function sanitizeContentReturn(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return ALLOWED_RETURN_PATHS.has(value) ? value : undefined;
}

export function withReturnTo(href: string, returnTo?: string): string {
  const safe = sanitizeContentReturn(returnTo);
  if (!safe) return href;
  const sep = href.includes("?") ? "&" : "?";
  return `${href}${sep}returnTo=${encodeURIComponent(safe)}`;
}

export function appendFlash(path: string, message: string): string {
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}flash=${encodeURIComponent(message)}`;
}
