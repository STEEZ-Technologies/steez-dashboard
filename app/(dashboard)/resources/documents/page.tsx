import { Plus } from "lucide-react";
import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { getDictionary, getLocale } from "@/lib/i18n";
import { getPublishState } from "@/lib/publish";
import { documentUrl } from "@/lib/document-url";
import { inDashboardLang } from "@/lib/document-text";
import { sanitizeContentReturn } from "@/lib/content-return-url";
import { CorbelLand } from "@/components/corbel-dashboard";
import { PublishBanner } from "@/components/shell/publish-banner";
import { PageHeader } from "@/components/shell/page-header";
import { LinkButton } from "@/components/ui/link-button";
import { DocumentsList, type DocumentGroupRow } from "@/components/documents/documents-list";

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const [{ returnTo: rawReturnTo }, { tenantId, role }] = await Promise.all([
    searchParams,
    getTenantFromSession(),
  ]);
  const returnTo = sanitizeContentReturn(rawReturnTo);
  const [dict, locale, publishState] = await Promise.all([
    getDictionary(),
    getLocale(),
    getPublishState(tenantId),
  ]);
  const t = dict.documents;
  const [groups, tenant] = await Promise.all([
    prisma.documentGroup.findMany({
      where: { tenantId },
      orderBy: { sortOrder: "asc" },
      include: { documents: { orderBy: { sortOrder: "asc" } } },
    }),
    prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { siteUrl: true } }),
  ]);

  const rows = (section: "CERTIFICATES" | "COMPANY"): DocumentGroupRow[] =>
    groups
      .filter((g) => g.section === section)
      .map((g) => ({
        id: g.id,
        title: inDashboardLang(g.title, locale),
        documents: g.documents.map((d) => ({
          id: d.id,
          label: inDashboardLang(d.label, locale),
          url: documentUrl(d.filePath, tenant.siteUrl),
          published: d.published,
        })),
      }));

  const section = (i: number, key: "CERTIFICATES" | "COMPANY", title: string, help: string) => (
    <CorbelLand i={i} as="section" className="cb-pane p-4 sm:p-5">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 mb-4 max-w-2xl text-sm text-muted-foreground">{help}</p>
      <DocumentsList groups={rows(key)} />
    </CorbelLand>
  );

  return (
    <div className="corbel-stagger space-y-6">
      <PublishBanner
        pendingCount={publishState.pendingCount}
        configured={publishState.configured}
        canPublish={role === "OWNER"}
      />
      <PageHeader
        title={t.title}
        description={t.subtitle}
        backHref={returnTo ?? "/resources"}
        backLabel={returnTo?.startsWith("/content") ? dict.nav.content : dict.nav.resources}
        action={
          <LinkButton size="lg" className="h-11 rounded-full px-5 text-sm font-semibold shadow-md" href="/resources/documents/groups/new">
            <Plus className="size-4" /> {t.newGroup}
          </LinkButton>
        }
      />
      {section(0, "CERTIFICATES", t.sectionCertificates, t.sectionCertificatesHelp)}
      {section(1, "COMPANY", t.sectionCompany, t.sectionCompanyHelp)}
    </div>
  );
}
