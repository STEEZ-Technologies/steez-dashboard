import { FileText, Plus } from "lucide-react";
import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { getPublishState } from "@/lib/publish";
import { getDictionary, getLocale } from "@/lib/i18n";
import { formatWhen, isUpcoming } from "@/lib/news-events";
import { youTubeUrl } from "@/lib/youtube";
import { localizedDefaults, readLocalized } from "@/lib/localized";
import { readStats, STAT_COUNT } from "@/lib/home-content";
import { withReturnTo } from "@/lib/content-return-url";
import { CorbelLand, CorbelStatStrip } from "@/components/corbel-dashboard";
import { PublishBanner } from "@/components/shell/publish-banner";
import { PageHeader } from "@/components/shell/page-header";
import { LinkButton } from "@/components/ui/link-button";
import { ArticlesTable, type ArticleRow } from "@/components/news/articles-table";
import { EventsTable, type NewsEventRow } from "@/components/news/events-table";
import { ResourcesTable, type GuideRow } from "@/components/resources/resources-table";
import { VideosTable, type VideoRow } from "@/components/resources/videos-table";
import { CompanyForm } from "@/components/company/CompanyForm";
import { OfficesTable, type OfficeRow } from "@/components/company/offices-table";
import { HomeContentForm } from "@/components/homepage/HomeContentForm";
import { ALL_EDIT_LANGS, LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { ContentHub } from "@/components/content/content-hub";
import { updateCompanyProfile } from "@/app/(dashboard)/company/actions";
import { updateHomeContent } from "@/app/(dashboard)/homepage/actions";

export default async function ContentPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ tab }, { tenantId, role }, dict, locale] = await Promise.all([
    searchParams,
    getTenantFromSession(),
    getDictionary(),
    getLocale(),
  ]);

  const [
    publishState,
    tenant,
    articles,
    newsEvents,
    guides,
    videos,
    docGroups,
    docs,
    profile,
    offices,
    home,
  ] = await Promise.all([
    getPublishState(tenantId),
    prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { slug: true } }),
    prisma.article.findMany({ where: { tenantId }, orderBy: { sortOrder: "asc" } }),
    prisma.newsEvent.findMany({ where: { tenantId }, orderBy: { sortOrder: "asc" } }),
    prisma.guide.findMany({ where: { tenantId }, orderBy: { sortOrder: "asc" } }),
    prisma.video.findMany({ where: { tenantId }, orderBy: { sortOrder: "asc" } }),
    prisma.documentGroup.count({ where: { tenantId } }),
    prisma.document.count({ where: { tenantId } }),
    prisma.companyProfile.findUnique({ where: { tenantId } }),
    prisma.office.findMany({ where: { tenantId }, orderBy: { sortOrder: "asc" } }),
    prisma.homeContent.findUnique({ where: { tenantId } }),
  ]);

  const isKawada = tenant.slug === "kawada";
  const isKomibright = tenant.slug === "komibright";
  const showResources = !isKawada;
  const canEditCompany = role === "OWNER";
  const zh = locale === "zh";

  const newsReturn = "/content?tab=news";
  const resourcesReturn = "/content?tab=resources";
  const companyReturn = "/content?tab=company";
  const homepageReturn = "/content?tab=homepage";

  const articleRows: ArticleRow[] = articles.map((a) => ({
    id: a.id,
    titleEn: a.titleEn,
    topic: a.topic,
    published: a.published,
  }));

  const eventRows: NewsEventRow[] = newsEvents.map((e) => ({
    id: e.id,
    titleEn: e.titleEn,
    kind: e.kind,
    when: formatWhen(e),
    upcoming: isUpcoming(e),
    published: e.published,
  }));

  const guideRows: GuideRow[] = guides.map((g) => ({
    id: g.id,
    titleEn: g.titleEn,
    reader: g.reader,
    published: g.published,
  }));

  const videoRows: VideoRow[] = videos.map((v) => ({
    id: v.id,
    titleEn: v.titleEn,
    titleZh: v.titleZh,
    kind: v.kind,
    short: v.short,
    url: youTubeUrl(v.youtubeId, v.short),
    published: v.published,
  }));

  const officeRows: OfficeRow[] = offices.map((o) => {
    const name = readLocalized(o.name);
    return {
      id: o.id,
      nameEn: name?.en ?? o.key,
      nameZh: name?.zh ?? null,
      addressEn: readLocalized(o.address)?.en ?? "",
      showMap: o.showMap,
      published: o.published,
    };
  });

  const socials = Array.isArray(profile?.socials)
    ? (profile.socials as { network: string; url: string }[])
        .map((s) => `${s.network} ${s.url}`)
        .join("\n")
    : "";

  const savedStats = readStats(home?.stats);
  const homeStats = Array.from({ length: STAT_COUNT }, (_, i) => {
    const s = savedStats[i];
    return {
      figure: localizedDefaults(s?.figure),
      unit: localizedDefaults(s?.unit),
      label: localizedDefaults(s?.label),
      body: localizedDefaults(s?.body),
      href: s?.href ?? "/",
    };
  });

  const publishedArticles = articleRows.filter((a) => a.published).length;
  const upcomingEvents = eventRows.filter((e) => e.upcoming).length;
  const publishedOffices = officeRows.filter((o) => o.published).length;

  const stats = showResources
    ? [
        {
          label: zh ? "文章" : "Articles",
          value: articleRows.length,
          meta: `${publishedArticles} ${dict.news.published.toLowerCase()}`,
        },
        {
          label: dict.newsEvents.title,
          value: eventRows.length,
          meta: `${upcomingEvents} ${dict.newsEvents.upcoming.toLowerCase()}`,
        },
        {
          label: dict.nav.resources,
          value: guideRows.length + videoRows.length,
          meta: zh
            ? `${guideRows.length} 篇指南 · ${videoRows.length} 个视频`
            : `${guideRows.length} guides · ${videoRows.length} videos`,
        },
        {
          label: zh ? "文档与办事处" : "Docs & offices",
          value: docs + officeRows.length,
          meta: zh
            ? `${docs} 份文档 · ${officeRows.length} 个办事处`
            : `${docs} docs · ${officeRows.length} offices`,
        },
      ]
    : [
        {
          label: zh ? "文章" : "Articles",
          value: articleRows.length,
          meta: `${publishedArticles} ${dict.news.published.toLowerCase()}`,
        },
        {
          label: dict.newsEvents.title,
          value: eventRows.length,
          meta: `${upcomingEvents} ${dict.newsEvents.upcoming.toLowerCase()}`,
        },
        {
          label: dict.company.officesTitle,
          value: officeRows.length,
          meta: `${publishedOffices} ${dict.news.published.toLowerCase()}`,
        },
      ];

  const newsPanel = (
    <>
      <CorbelLand i={0} as="section" className="cb-pane overflow-hidden p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{dict.pages.news.title}</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{dict.news.subtitle}</p>
          </div>
          <LinkButton
            href={withReturnTo("/news/new", newsReturn)}
            className="self-start rounded-full px-4 sm:self-auto"
          >
            <Plus className="size-4" /> {dict.actions.newArticle}
          </LinkButton>
        </div>
        <ArticlesTable
          articles={articleRows}
          companyLabel={isKawada ? "Company" : undefined}
          returnTo={newsReturn}
        />
      </CorbelLand>

      <CorbelLand i={1} as="section" className="cb-pane overflow-hidden p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{dict.newsEvents.title}</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {dict.newsEvents.subtitle}
            </p>
          </div>
          <LinkButton
            href={withReturnTo("/news/events/new", newsReturn)}
            variant="outline"
            className="self-start sm:self-auto"
          >
            <Plus /> {dict.actions.newEvent}
          </LinkButton>
        </div>
        <EventsTable events={eventRows} returnTo={newsReturn} />
      </CorbelLand>
    </>
  );

  const resourcesPanel = showResources ? (
    <>
      <CorbelLand i={0} as="section" className="cb-pane overflow-hidden p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{dict.pages.resources.title}</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {dict.resources.subtitle}
            </p>
          </div>
          <LinkButton
            href={withReturnTo("/resources/new", resourcesReturn)}
            className="self-start rounded-full px-4 sm:self-auto"
          >
            <Plus className="size-4" /> {dict.actions.newGuide}
          </LinkButton>
        </div>
        <ResourcesTable guides={guideRows} returnTo={resourcesReturn} />
      </CorbelLand>

      <CorbelLand i={1} as="section" className="cb-pane overflow-hidden p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{dict.videos.title}</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {dict.videos.subtitle}
            </p>
          </div>
          <LinkButton
            href={withReturnTo("/resources/videos/new", resourcesReturn)}
            variant="outline"
            className="self-start sm:self-auto"
          >
            <Plus /> {dict.actions.newVideo}
          </LinkButton>
        </div>
        <VideosTable videos={videoRows} returnTo={resourcesReturn} />
      </CorbelLand>

      <CorbelLand i={2} as="section" className="cb-pane p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{dict.documents.title}</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {dict.documents.summary
                .replace("{groups}", String(docGroups))
                .replace("{docs}", String(docs))}
            </p>
          </div>
          <LinkButton
            href={withReturnTo("/resources/documents", resourcesReturn)}
            variant="outline"
            className="self-start sm:self-auto"
          >
            <FileText /> {dict.documents.manage}
          </LinkButton>
        </div>
      </CorbelLand>
    </>
  ) : undefined;

  const companyPanel = (
    <>
      <CorbelLand i={0} as="div">
        {!canEditCompany && (
          <p className="mb-4 text-sm text-muted-foreground">{dict.company.readOnly}</p>
        )}
        <LanguageScope langs={isKomibright ? ALL_EDIT_LANGS : undefined}>
          <LanguageTabs />
          <CompanyForm
            action={updateCompanyProfile}
            canEdit={canEditCompany}
            returnTo={companyReturn}
            defaultValues={{
              email: profile?.email ?? "",
              phone: profile?.phone ?? "",
              whatsapp: profile?.whatsapp ?? "",
              icpNumber: profile?.icpNumber ?? "",
              catalogueUrl: profile?.catalogueUrl ?? "",
              replyWithin: localizedDefaults(profile?.replyWithin),
              footerAddress: localizedDefaults(profile?.footerAddress),
              salesName: profile?.salesName ?? "",
              salesRole: localizedDefaults(profile?.salesRole),
              salesBase: localizedDefaults(profile?.salesBase),
              salesWhatsapp: profile?.salesWhatsapp ?? "",
              salesEmail: profile?.salesEmail ?? "",
              salesWeb: profile?.salesWeb ?? "",
              socials,
            }}
          />
        </LanguageScope>
      </CorbelLand>

      <CorbelLand i={1} as="section" className="cb-pane max-w-2xl overflow-hidden p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">{dict.company.officesTitle}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{dict.company.officesSubtitle}</p>
          </div>
          {canEditCompany && (
            <LinkButton href={withReturnTo("/company/offices/new", companyReturn)}>
              <Plus /> {dict.company.newOffice}
            </LinkButton>
          )}
        </div>
        <OfficesTable offices={officeRows} canEdit={canEditCompany} returnTo={companyReturn} />
      </CorbelLand>
    </>
  );

  const homepagePanel = (
    <CorbelLand i={0} as="div">
      <LanguageScope langs={isKomibright ? ALL_EDIT_LANGS : undefined}>
        <LanguageTabs />
        <HomeContentForm
          action={updateHomeContent}
          returnTo={homepageReturn}
          defaultValues={{
            heroTitle: localizedDefaults(home?.heroTitle),
            heroSub: localizedDefaults(home?.heroSub),
            stats: homeStats,
          }}
        />
      </LanguageScope>
    </CorbelLand>
  );

  return (
    <div className="corbel-stagger">
      <PublishBanner
        pendingCount={publishState.pendingCount}
        configured={publishState.configured}
        canPublish={role === "OWNER"}
      />
      <PageHeader
        eyebrow={dict.pages.content.eyebrow}
        title={dict.pages.content.title}
        description={
          showResources
            ? zh
              ? "管理资讯文章、活动、资料、公司信息和首页内容。"
              : "Manage news articles, events, resources, company details, and homepage copy."
            : zh
              ? "管理资讯文章、活动、公司信息和首页内容。"
              : "Manage news articles, events, company details, and homepage copy."
        }
        action={
          <LinkButton
            size="lg"
            className="h-11 rounded-full px-5 text-sm font-semibold shadow-md"
            href={withReturnTo("/news/new", newsReturn)}
          >
            <Plus className="size-4" /> {dict.actions.newArticle}
          </LinkButton>
        }
      />
      <CorbelStatStrip
        label={zh ? "内容概览" : "Content summary"}
        stats={stats}
      />
      <ContentHub
        initialTab={tab}
        showResources={showResources}
        counts={{
          news: articleRows.length + eventRows.length,
          resources: guideRows.length + videoRows.length,
          offices: officeRows.length,
        }}
        newsPanel={newsPanel}
        resourcesPanel={resourcesPanel}
        companyPanel={companyPanel}
        homepagePanel={homepagePanel}
      />
    </div>
  );
}
