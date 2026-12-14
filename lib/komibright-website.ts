export const komibrightLanguages = {
  en: "English",
  zh: "中文",
  es: "Español",
  fr: "Français",
  it: "Italiano",
  ja: "日本語",
} as const;

export type KomibrightLanguage = keyof typeof komibrightLanguages;

export const komibrightPages = [
  ["home", "Home", "首页", ""],
  ["products", "Products", "产品", "products"],
  ["about-us", "About us", "关于我们", "about-us"],
  ["information", "Resources", "资源", "information"],
  ["news", "News", "新闻", "news"],
  ["contact", "Contact", "联系", "contact"],
  ["find", "System finder", "选型工具", "find"],
  ["eco-friendly", "Eco-friendly", "环保", "eco-friendly"],
  ["privacy", "Privacy", "隐私", "privacy"],
  ["terms", "Terms", "条款", "terms"],
] as const;

export function isKomibrightLanguage(value: string): value is KomibrightLanguage {
  return Object.hasOwn(komibrightLanguages, value);
}

export function isKomibrightPage(value: string) {
  return komibrightPages.some(([slug]) => slug === value);
}

export function isKomibrightEditablePage(value: string) {
  if (isKomibrightPage(value)) return true;
  const parts = value.split("/");
  return parts[0] === "detail" && [3, 4].includes(parts.length)
    && ["products", "news", "information"].includes(parts[1])
    && parts.slice(2).every(part => /^[a-z0-9-]{1,100}$/.test(part));
}

export function komibrightSitePath(page: string, language: string) {
  if (!isKomibrightLanguage(language)) return null;
  const prefix = language === "en" ? "" : `/${language}`;
  if (page.startsWith("detail/") && isKomibrightEditablePage(page)) return `${prefix}/${page.slice(7)}/`;
  const definition = komibrightPages.find(([slug]) => slug === page);
  if (!definition) return null;
  return `${prefix}/${definition[3] ? `${definition[3]}/` : ""}`;
}

export function komibrightPageFromPath(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  const language = parts[0] && isKomibrightLanguage(parts[0]) ? parts.shift()! : "en";
  const page = parts[0] ?? "home";
  if (parts.length > 1) {
    const detail = `detail/${parts.join("/")}`;
    return isKomibrightEditablePage(detail) ? { page: detail, language } : null;
  }
  if (!isKomibrightPage(page)) return null;
  return { page, language };
}
