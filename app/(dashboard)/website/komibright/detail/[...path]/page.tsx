import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getLocale } from "@/lib/i18n";
import { getTenantFromSession } from "@/lib/tenant";
import { isKomibrightEditablePage, isKomibrightLanguage, komibrightLanguages, komibrightSitePath } from "@/lib/komibright-website";
import { KomibrightLiveEditor } from "../../[page]/live-editor";

export default async function KomibrightDetailPage({ params, searchParams }: {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const [{ path }, query, locale, actor] = await Promise.all([params, searchParams, getLocale(), getTenantFromSession()]);
  const page = `detail/${path.join("/")}`;
  const language = query.lang && isKomibrightLanguage(query.lang) ? query.lang : (isKomibrightLanguage(locale) ? locale : "en");
  const sitePath = komibrightSitePath(page, language);
  if (!isKomibrightEditablePage(page) || !sitePath) notFound();
  const tenant = await prisma.tenant.findUnique({ where: { id: actor.tenantId }, select: { slug: true } });
  if (tenant?.slug !== "komibright") notFound();
  const where = { tenantId: actor.tenantId, page, language };
  const [copy, revisions, media] = await Promise.all([
    prisma.websiteCopy.findMany({ where, select: { position: true, text: true, version: true } }),
    prisma.websiteCopyRevision.findMany({ where, orderBy: { version: "asc" }, select: { position: true, before: true } }),
    prisma.websiteMedia.findMany({ where, select: { id: true, section: true, kind: true, label: true, url: true, version: true } }),
  ]);
  const originals = new Map<number, string>();
  for (const revision of revisions) if (!originals.has(revision.position) && revision.before !== null) originals.set(revision.position, revision.before);
  const copyDrafts = copy.flatMap(row => {
    const original = originals.get(row.position);
    return original === undefined ? [] : [{ ...row, original }];
  });
  const zh = locale === "zh";
  const parent = path[0] === "information" ? "information" : path[0] === "news" ? "news" : "products";
  return <section className="komibright-editor min-w-0 space-y-5">
    <header className="space-y-3">
      <Link href={`/website/komibright/${parent}?lang=${language}`} className="text-sm font-medium text-primary underline">← {zh ? "返回列表" : "Back to list"}</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-3xl font-semibold">{zh ? "网站编辑器" : "Website editor"} <span className="text-lg font-normal text-muted-foreground">· {path.at(-1)?.replaceAll("-", " ")}</span></h1>
          <p className="mt-1 text-sm text-muted-foreground">{zh ? "在左侧查看详情页，在右侧修改文字与媒体。" : "View the detail page on the left. Edit copy and media on the right."}</p></div>
        <a href={`https://komibright.steez.digital${sitePath}`} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary underline">{zh ? "查看当前网站 ↗" : "View live page ↗"}</a>
      </div>
      <nav aria-label={zh ? "内容语言" : "Content language"} className="flex flex-wrap gap-4 text-sm">
        {Object.entries(komibrightLanguages).map(([key, label]) => <Link key={key} href={`/website/komibright/${page}?lang=${key}`}
          aria-current={language === key ? "page" : undefined} className={language === key ? "font-semibold underline" : "text-muted-foreground"}>{label}</Link>)}
      </nav>
    </header>
    <KomibrightLiveEditor key={`${page}/${language}`} page={page} language={language}
      liveUrl={`https://komibright.steez.digital${sitePath}`}
      proxyUrl={`/api/komibright-live${sitePath}`}
      copy={copyDrafts} media={media} zh={zh} />
  </section>;
}
