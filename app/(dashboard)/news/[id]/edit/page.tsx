import { notFound } from "next/navigation";
import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { getPublicUrl } from "@/lib/oss";
import { CorbelLand } from "@/components/corbel-dashboard";
import { ArticleForm } from "@/components/news/ArticleForm";
import { ArticleBlocks, type ArticleBlockRow } from "@/components/news/article-blocks";
import { PageHeader } from "@/components/shell/page-header";
import { LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { updateArticle } from "../../actions";
import { HistoryCard } from "@/components/shared/HistoryCard";
import { getDictionary } from "@/lib/i18n";
import { sanitizeContentReturn } from "@/lib/content-return-url";

export default async function EditArticlePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const [{ id }, { returnTo: rawReturnTo }, { tenantId }, dict] = await Promise.all([
    params,
    searchParams,
    getTenantFromSession(),
    getDictionary(),
  ]);
  const returnTo = sanitizeContentReturn(rawReturnTo);
  const article = await prisma.article.findFirst({ where: { id, tenantId } });
  if (!article) notFound();

  const blockRows = await prisma.articleBlock.findMany({
    where: { articleId: article.id },
    orderBy: { sortOrder: "asc" },
  });
  const blocks: ArticleBlockRow[] = blockRows.map((b) => ({
    id: b.id,
    kind: b.kind as ArticleBlockRow["kind"],
    textEn: b.textEn,
    textZh: b.textZh,
    itemsEn: (b.itemsEn as string[] | null) ?? null,
    itemsZh: (b.itemsZh as string[] | null) ?? null,
  }));

  return (
    <div className="corbel-stagger">
      <PageHeader
        eyebrow={dict.pages.news.eyebrow}
        title={dict.actions.edit}
        description={article.titleEn}
        backHref={returnTo ?? "/news"}
        backLabel={returnTo?.startsWith("/content") ? dict.nav.content : dict.nav.news}
      />
      <CorbelLand i={0} as="div">
        <LanguageScope>
          <LanguageTabs />
          <ArticleForm
            action={updateArticle.bind(null, article.id)}
            submitLabel={dict.actions.saveChanges}
            returnTo={returnTo}
            defaultImageUrl={article.imagePath ? getPublicUrl(article.imagePath) : undefined}
            defaultValues={{
              slug: article.slug,
              titleEn: article.titleEn,
              titleZh: article.titleZh ?? "",
              standfirstEn: article.standfirstEn ?? "",
              standfirstZh: article.standfirstZh ?? "",
              metaTitleEn: article.metaTitleEn ?? "",
              metaTitleZh: article.metaTitleZh ?? "",
              keywordsEnText: article.keywordsEn.join(", "),
              keywordsZhText: article.keywordsZh.join(", "),
              imagePath: article.imagePath ?? "",
              imageAltEn: article.imageAltEn ?? "",
              imageAltZh: article.imageAltZh ?? "",
              topic: article.topic,
              published: article.published,
            }}
          />

          <Card className="cb-pane mt-6 max-w-2xl border-0">
            <CardHeader>
              <CardTitle>Article text</CardTitle>
            </CardHeader>
            <CardContent>
              <ArticleBlocks articleId={article.id} blocks={blocks} />
            </CardContent>
          </Card>
        </LanguageScope>
      </CorbelLand>

      <CorbelLand i={1} as="div">
        <HistoryCard entity="article" id={article.id} />
      </CorbelLand>
    </div>
  );
}
