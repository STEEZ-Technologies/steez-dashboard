import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { formatWhen, isUpcoming } from "@/lib/news-events";
import { youTubeUrl } from "@/lib/youtube";
import { ArticlesTable, type ArticleRow } from "@/components/news/articles-table";
import { EventsTable, type NewsEventRow } from "@/components/news/events-table";
import { ResourcesTable, type GuideRow } from "@/components/resources/resources-table";
import { VideosTable, type VideoRow } from "@/components/resources/videos-table";
import { getPublicUrl } from "@/lib/oss";
import { productCompleteness } from "@/lib/completeness";
import { ProductsTable, type ProductRow } from "@/components/products/products-table";
import { CorbelLand } from "@/components/corbel-dashboard";

const actionClass = "inline-flex min-h-9 items-center gap-2 rounded-lg border border-primary/20 bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90";

function HubSection({ i = 1, title, count, href, action, children }: { i?: number; title: string; count: number; href: string; action: string; children: React.ReactNode }) {
  return <CorbelLand i={i} className="min-w-0 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-lg font-semibold">{title} <span className="text-sm font-normal text-muted-foreground">{count}</span></h3>
      <Link href={href} className={actionClass}><Plus className="size-4" />{action}</Link>
    </div>
    {children}
  </CorbelLand>;
}

export async function KomibrightContentHub({ page, tenantId, zh }: { page: string; tenantId: string; zh: boolean }) {
  if (page === "products") {
    const [products, categories, tenant] = await Promise.all([
      prisma.product.findMany({ where: { tenantId }, orderBy: { sortOrder: "asc" }, include: { category: true, _count: { select: { images: true } } } }),
      prisma.category.findMany({ where: { tenantId }, orderBy: { sortOrder: "asc" }, select: { label: true } }),
      prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { siteUrl: true } }),
    ]);
    const rows: ProductRow[] = products.map(p => ({ id: p.id, slug: p.slug, name: p.name, model: p.model, categoryLabel: p.category?.label ?? null, featured: p.featured, published: p.published, imageUrl: p.imagePath ? getPublicUrl(p.imagePath) : null, completeness: productCompleteness({ nameZh: p.nameZh, description: p.description, descriptionZh: p.descriptionZh, imagePath: p.imagePath, galleryCount: p._count.images, categoryId: p.categoryId, specs: p.specs }, { lean: true }) }));
    return <section aria-label={zh ? "产品内容" : "Product content"} className="cb-pane space-y-5 p-4 sm:p-6">
      <div><h2 className="text-xl font-semibold">{zh ? "管理产品" : "Manage products"}</h2><p className="text-sm text-muted-foreground">{zh ? "新建、编辑、排序和发布产品。" : "Create, edit, reorder, and publish products."}</p></div>
      <HubSection title={zh ? "产品" : "Products"} count={rows.length} href="/products/new" action={zh ? "新建产品" : "New product"}><ProductsTable products={rows} categories={categories} siteUrl={tenant.siteUrl} /></HubSection>
    </section>;
  }
  if (page === "news") {
    const [articles, events] = await Promise.all([
      prisma.article.findMany({ where: { tenantId }, orderBy: { sortOrder: "asc" } }),
      prisma.newsEvent.findMany({ where: { tenantId }, orderBy: { sortOrder: "asc" } }),
    ]);
    const articleRows: ArticleRow[] = articles.map(a => ({ id: a.id, titleEn: a.titleEn, topic: a.topic, published: a.published }));
    const eventRows: NewsEventRow[] = events.map(e => ({ id: e.id, titleEn: e.titleEn, kind: e.kind, when: formatWhen(e), upcoming: isUpcoming(e), published: e.published }));
    return <section aria-label={zh ? "新闻内容" : "News content"} className="cb-pane space-y-6 p-4 sm:p-6">
      <div><h2 className="text-xl font-semibold">{zh ? "管理新闻内容" : "Manage news content"}</h2><p className="text-sm text-muted-foreground">{zh ? "从这里新建、编辑和排序新闻。" : "Create, edit, and reorder news from here."}</p></div>
      <HubSection i={1} title={zh ? "文章" : "Articles"} count={articleRows.length} href="/news/new" action={zh ? "新建文章" : "New article"}><ArticlesTable articles={articleRows} /></HubSection>
      <HubSection i={2} title={zh ? "活动" : "Events"} count={eventRows.length} href="/news/events/new" action={zh ? "新建活动" : "New event"}><EventsTable events={eventRows} /></HubSection>
    </section>;
  }
  if (page === "information") {
    const [guides, videos, groups, documents] = await Promise.all([
      prisma.guide.findMany({ where: { tenantId }, orderBy: { sortOrder: "asc" } }),
      prisma.video.findMany({ where: { tenantId }, orderBy: { sortOrder: "asc" } }),
      prisma.documentGroup.count({ where: { tenantId } }),
      prisma.document.count({ where: { tenantId } }),
    ]);
    const guideRows: GuideRow[] = guides.map(g => ({ id: g.id, titleEn: g.titleEn, reader: g.reader, published: g.published }));
    const videoRows: VideoRow[] = videos.map(v => ({ id: v.id, titleEn: v.titleEn, titleZh: v.titleZh, kind: v.kind, short: v.short, url: youTubeUrl(v.youtubeId, v.short), published: v.published }));
    return <section aria-label={zh ? "资源内容" : "Resources content"} className="cb-pane space-y-6 p-4 sm:p-6">
      <div><h2 className="text-xl font-semibold">{zh ? "管理资源内容" : "Manage resources content"}</h2><p className="text-sm text-muted-foreground">{zh ? "从这里新建、编辑和排序资源。" : "Create, edit, and reorder resources from here."}</p></div>
      <HubSection i={1} title={zh ? "指南" : "Guides"} count={guideRows.length} href="/resources/new" action={zh ? "新建指南" : "New guide"}><ResourcesTable guides={guideRows} /></HubSection>
      <HubSection i={2} title={zh ? "视频" : "Videos"} count={videoRows.length} href="/resources/videos/new" action={zh ? "新建视频" : "New video"}><VideosTable videos={videoRows} /></HubSection>
      <CorbelLand i={3} className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="text-lg font-semibold">{zh ? "文档" : "Documents"}</h3><p className="text-sm text-muted-foreground">{groups} {zh ? "个分组" : "groups"} · {documents} {zh ? "份文档" : "documents"}</p></div>
        <Link href="/resources/documents" className={actionClass}><FileText className="size-4" />{zh ? "管理文档" : "Manage documents"}</Link>
      </CorbelLand>
    </section>;
  }
  return null;
}
