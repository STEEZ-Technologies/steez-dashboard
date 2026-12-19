import { Plus, Package } from "lucide-react";
import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { getPublicUrl } from "@/lib/oss";
import { getPublishState } from "@/lib/publish";
import { PublishBanner } from "@/components/shell/publish-banner";
import { PageHeader } from "@/components/shell/page-header";
import { CorbelLand, CorbelStatStrip } from "@/components/corbel-dashboard";
import { LinkButton } from "@/components/ui/link-button";
import { EmptyState } from "@/components/shell/empty-state";
import { getDictionary } from "@/lib/i18n";
import { productCompleteness } from "@/lib/completeness";
import { ProductsTable, type ProductRow } from "@/components/products/products-table";
import { ProductsMoreMenu } from "@/components/products/products-more-menu";

export default async function ProductsPage() {
  const { tenantId, role } = await getTenantFromSession();
  const dict = await getDictionary();
  const publishState = await getPublishState(tenantId);
  const [products, categories, tenant] = await Promise.all([
    prisma.product.findMany({
      where: { tenantId },
      orderBy: { sortOrder: "asc" },
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { imagePath: true } },
        _count: { select: { images: true } },
      },
    }),
    prisma.category.findMany({
      where: { tenantId },
      orderBy: { sortOrder: "asc" },
      select: { label: true },
    }),
    prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { siteUrl: true, slug: true } }),
  ]);

  // KomiBright's site shows the gallery, not the main photo (see edit page).
  const lean = tenant.slug === "komibright";
  const rows: ProductRow[] = products.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    model: p.model,
    categoryLabel: p.category?.label ?? null,
    featured: p.featured,
    published: p.published,
    imageUrl: (lean ? (p.images[0]?.imagePath ?? p.imagePath) : p.imagePath)
      ? getPublicUrl((lean ? (p.images[0]?.imagePath ?? p.imagePath) : p.imagePath)!)
      : null,
    completeness: productCompleteness(
      {
        nameZh: p.nameZh,
        description: p.description,
        descriptionZh: p.descriptionZh,
        imagePath: p.imagePath,
        galleryCount: p._count.images,
        categoryId: p.categoryId,
        specs: p.specs,
      },
      { lean },
    ),
  }));

  const publishedCount = rows.filter((r) => r.published).length;
  const featuredCount = rows.filter((r) => r.featured).length;
  const avgReady =
    rows.length > 0
      ? Math.round(
          (rows.reduce((sum, r) => sum + r.completeness.done / Math.max(r.completeness.total, 1), 0) /
            rows.length) *
            100,
        )
      : 0;

  return (
    <div className="corbel-stagger">
      <PublishBanner
        pendingCount={publishState.pendingCount}
        configured={publishState.configured}
        canPublish={role === "OWNER"}
      />
      <PageHeader
        eyebrow={dict.pages.products.eyebrow}
        title={dict.pages.products.title}
        description={`${products.length} ${products.length === 1 ? dict.products.countOne : dict.products.countOther}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {tenant.slug === "kawada" && <LinkButton variant="outline" className="hidden lg:inline-flex" href="/website/products">{dict.nav.products} · {dict.nav.homepage === "首页" ? "页面内容" : "Page content"}</LinkButton>}
            <ProductsMoreMenu canImportKawada={tenant.slug === "kawada" && role === "OWNER"} />
            <LinkButton size="lg" className="h-11 rounded-full px-5 text-sm font-semibold shadow-md" href="/products/new">
              <Plus className="size-4" /> {dict.actions.newProduct}
            </LinkButton>
          </div>
        }
      />
      <CorbelStatStrip
        label="Catalog summary"
        stats={[
          { label: dict.pages.products.title, value: rows.length, meta: `${categories.length} ${dict.nav.categories.toLowerCase()}` },
          { label: dict.products.published, value: publishedCount, meta: `${rows.length - publishedCount} ${dict.products.draft.toLowerCase()}` },
          { label: dict.products.featured, value: featuredCount },
          { label: dict.products.colStatus, value: avgReady, format: "percent" },
        ]}
      />
      {rows.length === 0 ? (
        <CorbelLand i={2} as="div">
          <EmptyState
            icon={Package}
            title={dict.products.emptyTitle}
            description={dict.products.emptyDesc}
            action={
              <LinkButton href="/products/new">
                <Plus /> {dict.actions.newProduct}
              </LinkButton>
            }
          />
        </CorbelLand>
      ) : (
        <CorbelLand i={2} as="div">
          <ProductsTable products={rows} categories={categories} siteUrl={tenant.siteUrl} />
        </CorbelLand>
      )}
    </div>
  );
}
