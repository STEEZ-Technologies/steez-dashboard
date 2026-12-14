import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getLocale } from "@/lib/i18n";
import {
  isKomibrightLanguage,
  komibrightPages,
  komibrightSitePath,
} from "@/lib/komibright-website";
import { getTenantFromSession } from "@/lib/tenant";
import { KomibrightLiveEditor, type CopyHistoryEntry } from "./live-editor";
import { KomibrightContentHub } from "./content-hub";
import { KomibrightEditorPanels } from "./editor-panels";

export default async function KomibrightWebsitePage({
  params,
  searchParams,
}: {
  params: Promise<{ page: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const [{ page }, query, locale, actor] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getTenantFromSession(),
  ]);
  const definition = komibrightPages.find(([slug]) => slug === page);
  const language =
    query.lang && isKomibrightLanguage(query.lang)
      ? query.lang
      : isKomibrightLanguage(locale)
        ? locale
        : "en";
  const sitePath = komibrightSitePath(page, language);
  if (!definition || !sitePath) notFound();
  const tenant = await prisma.tenant.findUnique({
    where: { id: actor.tenantId },
    select: { slug: true },
  });
  if (tenant?.slug !== "komibright") notFound();

  const where = { tenantId: actor.tenantId, page, language };
  const [copy, revisions, media] = await Promise.all([
    prisma.websiteCopy.findMany({
      where,
      select: { position: true, text: true, version: true },
    }),
    prisma.websiteCopyRevision.findMany({
      where,
      orderBy: [{ version: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        position: true,
        version: true,
        action: true,
        before: true,
        after: true,
        userEmail: true,
        createdAt: true,
      },
    }),
    prisma.websiteMedia.findMany({
      where,
      select: {
        id: true,
        section: true,
        kind: true,
        label: true,
        url: true,
        version: true,
      },
    }),
  ]);
  const originals = new Map<number, string>();
  for (const revision of revisions) {
    if (!originals.has(revision.position) && revision.before !== null) {
      originals.set(revision.position, revision.before);
    }
  }
  const copyDrafts = copy.flatMap((row) => {
    const original = originals.get(row.position);
    return original === undefined ? [] : [{ ...row, original }];
  });
  const history: CopyHistoryEntry[] = [...revisions]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.version - a.version)
    .slice(0, 50)
    .map((r) => ({
      id: r.id,
      position: r.position,
      version: r.version,
      action: r.action,
      before: r.before,
      after: r.after,
      userEmail: r.userEmail,
      createdAt: r.createdAt.toISOString(),
    }));
  const zh = locale === "zh";

  if (page === "products" || page === "news" || page === "information") {
    return (
      <KomibrightEditorPanels
        zh={zh}
        content={
          <KomibrightContentHub
            page={page}
            tenantId={actor.tenantId}
            zh={zh}
          />
        }
        preview={
          <KomibrightLiveEditor
            key={`${page}/${language}`}
            page={page}
            language={language}
            liveUrl={`https://komibright.steez.digital${sitePath}`}
            proxyUrl={`/api/komibright-live${sitePath}`}
            copy={copyDrafts}
            media={media}
            history={history}
            zh={zh}
          />
        }
      />
    );
  }

  return (
    <KomibrightLiveEditor
      key={`${page}/${language}`}
      page={page}
      language={language}
      liveUrl={`https://komibright.steez.digital${sitePath}`}
      proxyUrl={`/api/komibright-live${sitePath}`}
      copy={copyDrafts}
      media={media}
      history={history}
      zh={zh}
    />
  );
}
