export const KAWADA_LIVE_PREFIXES = [
  "en",
  "zh",
  "es",
  "_next",
  "images",
  "videos",
  "brand",
  "expos",
  "files",
  "textures",
  "fonts",
  "spec-sheets",
  "lab-ref",
  "certificates",
] as const;

export function isKawadaLivePath(pathname: string): boolean {
  const clean = pathname.replace(/^\/+/, "");
  const first = clean.split("/", 1)[0];
  return (KAWADA_LIVE_PREFIXES as readonly string[]).includes(first);
}

export function isKawadaPagePath(pathname: string): boolean {
  const clean = pathname.replace(/^\/+/, "");
  const first = clean.split("/", 1)[0];
  return first === "en" || first === "zh" || first === "es";
}
