import {
  LayoutDashboard,
  ChartNoAxesCombined,
  FileText,
  Globe,
  Package,
  FolderTree,
  Newspaper,
  BookOpen,
  Users,
  Settings,
  Inbox,
  Building2,
  Contact,
  House,
  LifeBuoy,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  group: "Overview" | "Catalog" | "Workspace" | "Platform";
  /** Only rendered for STEEZ platform staff (see lib/super-admin.ts). */
  superAdminOnly?: boolean;
  /** false = reachable from its parent page and the command palette, but not
   *  listed in the sidebar. Keeps the sidebar to the handful of places a
   *  client actually goes. */
  inSidebar?: boolean;
  /** Other routes that light this item up in the sidebar — the hidden pages
   *  that live under it. */
  activeFor?: string[];
  /** Shown only on desktop viewports (>= lg). */
  desktopOnly?: boolean;
  /** Shown only on mobile viewports (< lg). */
  mobileOnly?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard, group: "Overview" },
  { href: "/leads", label: "Enquiries", icon: Inbox, group: "Overview" },
  { href: "/products", label: "Products", icon: Package, group: "Catalog", activeFor: ["/categories"] },
  { href: "/categories", label: "Categories", icon: FolderTree, group: "Catalog", inSidebar: false },
  { href: "/news", label: "News", icon: Newspaper, group: "Catalog" },
  { href: "/resources", label: "Resources", icon: BookOpen, group: "Catalog" },
  { href: "/homepage", label: "Homepage", icon: House, group: "Catalog" },
  { href: "/company", label: "Company", icon: Contact, group: "Catalog" },
  { href: "/team", label: "Team", icon: Users, group: "Workspace", inSidebar: false },
  { href: "/settings", label: "Settings", icon: Settings, group: "Workspace", activeFor: ["/team"] },
  { href: "/help", label: "Help", icon: LifeBuoy, group: "Workspace" },
  {
    href: "/admin",
    label: "Tenants",
    icon: Building2,
    group: "Platform",
    superAdminOnly: true,
  },
];

export const NAV_GROUPS = ["Overview", "Catalog", "Workspace", "Platform"] as const;

export function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export function isItemActive(pathname: string, item: NavItem): boolean {
  return [item.href, ...(item.activeFor ?? [])].some((h) => isActive(pathname, h));
}

const ZH_NAV_LABELS: Record<string, string> = {
  "/": "概览",
  "/leads": "询盘",
  "/content": "内容",
  "/products": "产品",
  "/categories": "分类",
  "/news": "新闻",
  "/resources": "资源",
  "/homepage": "首页",
  "/company": "公司",
  "/team": "团队",
  "/settings": "设置",
  "/help": "帮助",
  "/admin": "工作区",
};

function localizeItems(items: NavItem[], locale: string): NavItem[] {
  if (locale !== "zh") return items;
  return items.map((item) => ({
    ...item,
    label: ZH_NAV_LABELS[item.href] ?? item.label,
  }));
}

export function workspaceNav(tenantSlug: string, locale: string): NavItem[] {
  const base = localizeItems(NAV_ITEMS, locale);
  if (tenantSlug === "komibright") {
    const google: NavItem = {
      href: "/google",
      label: locale === "zh" ? "Google 分析" : "Google Analytics",
      icon: ChartNoAxesCombined,
      group: "Overview",
    };
    const website: NavItem = {
      href: "/website/komibright/home",
      activeFor: ["/website/komibright", "/news", "/resources", "/homepage", "/company"],
      label: locale === "zh" ? "网站编辑" : "Website",
      icon: Globe,
      group: "Catalog",
      desktopOnly: true,
    };
    const content: NavItem = {
      href: "/content",
      activeFor: ["/content", "/news", "/resources", "/homepage", "/company"],
      label: locale === "zh" ? "内容" : "Content",
      icon: FileText,
      group: "Catalog",
      mobileOnly: true,
    };
    return base.flatMap((item) => item.group !== "Catalog" ? item.href === "/leads" ? [item, google] : [item] : item.href === "/products" ? [website, content, item] : []);
  }
  if (tenantSlug !== "kawada") return base;
  const kawadaCatalog: NavItem[] = [
    {
      href: "/website/home",
      activeFor: ["/website"],
      label: locale === "zh" ? "网站编辑" : "Website",
      icon: Globe,
      group: "Catalog",
      desktopOnly: true,
    },
    {
      href: "/content",
      activeFor: ["/content", "/news", "/homepage", "/company"],
      label: locale === "zh" ? "内容" : "Content",
      icon: FileText,
      group: "Catalog",
      mobileOnly: true,
    },
    {
      href: "/products",
      activeFor: ["/categories"],
      label: locale === "zh" ? "产品" : "Products",
      icon: Package,
      group: "Catalog",
    },
  ];
  return base.flatMap((item) =>
    item.group !== "Catalog"
      ? [item]
      : item.href === "/products"
        ? kawadaCatalog
        : [],
  );
}

export function isWebsiteNavItem(item: NavItem): boolean {
  return item.href === "/website" || item.href.startsWith("/website/");
}

export function desktopWorkspaceNav(tenantSlug: string, locale: string): NavItem[] {
  return workspaceNav(tenantSlug, locale).filter((item) => !item.mobileOnly);
}

export function mobileWorkspaceNav(tenantSlug: string, locale: string): NavItem[] {
  return workspaceNav(tenantSlug, locale).filter(
    (item) => !item.desktopOnly && !isWebsiteNavItem(item),
  );
}
