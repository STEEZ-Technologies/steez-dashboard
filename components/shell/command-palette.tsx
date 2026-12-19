"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Plus } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { desktopWorkspaceNav, mobileWorkspaceNav } from "./nav-items";
import { requestDashboardNavigation } from "@/lib/dashboard-navigation";
import { useT } from "@/lib/i18n/provider";
import { useIsMobileShell } from "@/hooks/use-mobile";

type SearchResult = {
  products: { id: string; name: string; model: string }[];
  categories: { id: string; label: string }[];
};

const NO_RESULTS: SearchResult = { products: [], categories: [] };

export function CommandPalette({ tenantSlug }: { tenantSlug: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [fetched, setFetched] = useState<SearchResult>(NO_RESULTS);
  // An empty query shows nothing without having to clear state in an effect,
  // and it also hides results left over from the previous query.
  const results = query.trim() ? fetched : NO_RESULTS;
  const router = useRouter();
  const { dict, locale } = useT();
  const isMobileShell = useIsMobileShell();
  const navItems = isMobileShell
    ? mobileWorkspaceNav(tenantSlug, locale)
    : desktopWorkspaceNav(tenantSlug, locale);
  const NAV_LABEL_KEY: Record<string, keyof typeof dict.nav> = {
    "/": "overview",
    "/content": "content",
    "/products": "products",
    "/categories": "categories",
    "/news": "news",
    "/resources": "resources",
    "/homepage": "homepage",
    "/help": "help",
    "/company": "company",
    "/team": "team",
    "/settings": "settings",
  };

  useEffect(() => {
    if (!query.trim()) return;
    const id = setTimeout(() => {
      fetch(`/api/dashboard-search?q=${encodeURIComponent(query)}`)
        .then((r) => r.json())
        .then(setFetched)
        .catch(() => setFetched(NO_RESULTS));
    }, 200);
    return () => clearTimeout(id);
  }, [query]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  function go(href: string) {
    setOpen(false);
    requestDashboardNavigation(href, () => router.push(href));
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={dict.actions.search}
        className="inline-flex h-11 items-center gap-2.5 rounded-full bg-[var(--cb-glass)] px-3.5 text-[13px] font-medium text-muted-foreground shadow-[inset_0_0_0_1px_var(--cb-rim)] backdrop-blur-md transition-colors hover:bg-[var(--cb-glass-2)] hover:text-foreground sm:px-4"
      >
        <Search className="size-4 shrink-0" />
        <span className="hidden sm:inline">{dict.actions.search}</span>
        <kbd className="ml-1 hidden rounded-full bg-[var(--cb-well)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-muted-foreground sm:inline">
          ⌘K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder={dict.command.placeholder}
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>{dict.command.empty}</CommandEmpty>
          {(results.products.length > 0 || results.categories.length > 0) && (
            <>
              <CommandGroup heading={dict.command.products}>
                {results.products.map((p) => (
                  <CommandItem
                    key={p.id}
                    onSelect={() => go(`/products/${p.id}/edit`)}
                    value={`${p.name} ${p.model}`}
                  >
                    {p.name}
                    <span className="ml-auto text-xs text-muted-foreground">{p.model}</span>
                  </CommandItem>
                ))}
                {results.categories.map((c) => (
                  <CommandItem
                    key={c.id}
                    onSelect={() => go(`/categories/${c.id}/edit`)}
                    value={c.label}
                  >
                    {c.label}
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandSeparator />
            </>
          )}
          <CommandGroup heading={dict.command.navigate}>
            {navItems.map((item) => (
              <CommandItem
                key={item.href}
                onSelect={() => go(item.href)}
                value={dict.nav[NAV_LABEL_KEY[item.href]] ?? item.label}
              >
                <item.icon className="size-4" />
                {dict.nav[NAV_LABEL_KEY[item.href]] ?? item.label}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading={dict.command.create}>
            {tenantSlug !== "kawada" && <>
            <CommandItem onSelect={() => go("/products/new")} value="new product">
              <Plus className="size-4" />
              {dict.actions.newProduct}
            </CommandItem>
            <CommandItem onSelect={() => go("/categories/new")} value="new category">
              <Plus className="size-4" />
              {dict.actions.newCategory}
            </CommandItem>
            </>}
            <CommandItem onSelect={() => go("/team")} value="invite member">
              <Plus className="size-4" />
              {dict.nav.team}
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
