"use client";

import { Fragment } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { kawadaPages } from "@/lib/kawada-pages";
import { useT } from "@/lib/i18n/provider";

export function Breadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const { dict, locale } = useT();

  const LABELS: Record<string, string> = {
    "": dict.nav.overview,
    content: dict.nav.content,
    products: dict.nav.products,
    categories: dict.nav.categories,
    analytics: dict.nav.analytics,
    team: dict.nav.team,
    settings: dict.nav.settings,
    leads: dict.nav.leads,
    admin: dict.nav.admin,
    handover: dict.handover.action,
    news: dict.nav.news,
    resources: dict.nav.resources,
    events: dict.newsEvents.title,
    videos: dict.videos.title,
    homepage: dict.nav.homepage,
    help: dict.nav.help,
    company: dict.nav.company,
    offices: dict.company.officesTitle,
    documents: dict.documents.title,
    groups: dict.documents.group,
    preview: dict.publish.previewChanges,
    new: dict.actions.new,
    edit: dict.actions.edit,
  };
  function label(seg: string) {
    if (segments[0] === "website") {
      if (seg === "website") return locale === "zh" ? "网站" : "Website";
      const page = kawadaPages.find(([slug]) => slug === seg);
      if (page) return page[locale === "zh" ? 2 : 1];
    }
    return LABELS[seg] ?? seg;
  }

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          {segments.length === 0 ? (
            <BreadcrumbPage>{dict.nav.overview}</BreadcrumbPage>
          ) : (
            <BreadcrumbLink render={<Link href="/" />}>{dict.nav.overview}</BreadcrumbLink>
          )}
        </BreadcrumbItem>
        {segments.map((seg, i) => {
          const href = "/" + segments.slice(0, i + 1).join("/");
          const isLast = i === segments.length - 1;
          const isId = seg.length > 16 && !LABELS[seg]; // cuid-ish, skip label
          if (isId) return null;
          return (
            <Fragment key={href}>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {isLast ? (
                  <BreadcrumbPage>{label(seg)}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink render={<Link href={href} />}>
                    {label(seg)}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
