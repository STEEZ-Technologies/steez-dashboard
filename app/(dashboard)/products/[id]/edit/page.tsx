import { notFound } from "next/navigation";
import { BarChart3, ExternalLink } from "lucide-react";
import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { ProductForm } from "@/components/products/ProductForm";
import { formatSpecsText } from "@/lib/specs";
import { getPublicUrl } from "@/lib/oss";
import { updateProduct } from "../../actions";
import { PageHeader } from "@/components/shell/page-header";
import { CorbelLand } from "@/components/corbel-dashboard";
import { LinkButton } from "@/components/ui/link-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProductImages, type GalleryImage } from "@/components/products/product-images";
import { ProductModels3D, type ProductModel } from "@/components/products/product-models-3d";
import { ProductContent, type ProductContentRow } from "@/components/products/product-content";
import {
  ProductApplications,
  type ProductApplicationRow,
} from "@/components/products/product-applications";
import { readProductI18n, readTextI18n } from "@/lib/product-i18n";
import { HistoryCard } from "@/components/shared/HistoryCard";
import { ALL_EDIT_LANGS, LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { ProductTabs, ProductTabPanel } from "@/components/products/product-tabs";
import { CompletenessBar } from "@/components/products/completeness-bar";
import { productCompleteness } from "@/lib/completeness";

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;
  const { tenantId } = await getTenantFromSession();
  const [product, categories, tenant] = await Promise.all([
    prisma.product.findFirst({ where: { id, tenantId }, include: { fit: true } }),
    prisma.category.findMany({ where: { tenantId }, orderBy: { sortOrder: "asc" } }),
    prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { siteUrl: true, slug: true } }),
  ]);
  if (!product) notFound();
  // KomiBright's site never reads the dashboard's product photo or the
  // Featured flag — so its editors don't see them.
  const lean = tenant.slug === "komibright";
  const kawada = tenant.slug === "kawada";

  const [galleryRows, model3dRows, contentRows, applicationRows] = await Promise.all([
    prisma.productImage.findMany({
      where: { productId: product.id },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.productModel3D.findMany({
      where: { productId: product.id },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.productContent.findMany({
      where: { productId: product.id },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.productApplication.findMany({
      where: { productId: product.id },
      orderBy: { sortOrder: "asc" },
    }),
  ]);
  const gallery: GalleryImage[] = galleryRows.map((img) => ({
    id: img.id,
    url: getPublicUrl(img.imagePath),
  }));
  const models3d: ProductModel[] = model3dRows.map((m) => ({
    id: m.id,
    url: getPublicUrl(m.modelPath),
  }));
  const completeness = productCompleteness(
    {
      nameZh: product.nameZh,
      description: product.description,
      descriptionZh: product.descriptionZh,
      imagePath: product.imagePath,
      galleryCount: galleryRows.length,
      categoryId: product.categoryId,
      specs: product.specs,
    },
    { lean },
  );
  const contents: ProductContentRow[] = contentRows.map((c) => ({
    id: c.id,
    textEn: c.textEn,
    textZh: c.textZh,
    textI18n: readTextI18n(c.textI18n),
  }));
  const applications: ProductApplicationRow[] = applicationRows.map((a) => ({
    id: a.id,
    textEn: a.textEn,
    textZh: a.textZh,
    textI18n: readTextI18n(a.textI18n),
  }));

  return (
    <div className="corbel-stagger">
      <PageHeader
        eyebrow="Catalog"
        title={kawada ? product.name : "Edit product"}
        description={product.model}
        backHref="/products"
        backLabel="Products"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {tenant.siteUrl && (
              <LinkButton
                variant="outline"
                size="sm"
                href={`${tenant.siteUrl}/products/${product.slug}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink /> Preview on site
              </LinkButton>
            )}
            <LinkButton variant="outline" size="sm" href={`/products/${product.id}/analytics`}>
              <BarChart3 /> View analytics
            </LinkButton>
          </div>
        }
      />

      {/* KomiBright's site is published in six languages, so its products are
          edited in six. Kawada also edits Spanish. */}
      <LanguageScope langs={lean ? ALL_EDIT_LANGS : kawada ? ["en", "zh", "es"] : undefined}>
        <LanguageTabs />
        <ProductTabs initialTab={tab} kawada={kawada}>
          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <CorbelLand i={0} as="div" className="min-w-0 space-y-6">
              <ProductForm
                action={updateProduct.bind(null, product.id)}
                categories={categories}
                submitLabel="Save changes"
                lean={lean}
                kawada={kawada}
                defaultImageUrl={product.imagePath ? getPublicUrl(product.imagePath) : undefined}
                defaultValues={{
                  slug: product.slug,
                  model: product.model,
                  name: product.name,
                  nameZh: product.nameZh ?? "",
                  description: product.description ?? "",
                  descriptionZh: product.descriptionZh ?? "",
                  i18n: readProductI18n(product.i18n),
                  imagePath: product.imagePath ?? "",
                  categoryId: product.categoryId ?? "none",
                  specsText: formatSpecsText(product.specs),
                  kind: product.kind,
                  useCases: product.useCases,
                  featured: product.featured,
                  published: product.published,
                  fit: product.fit
                    ? {
                        litresPerDay: product.fit.litresPerDay,
                        minBar: product.fit.minBar,
                        sources: product.fit.sources,
                        dispensing: product.fit.dispensing,
                        powered: product.fit.powered,
                      }
                    : null,
                }}
              />

              {lean && (
                <ProductTabPanel tab="basics">
                  <Card>
                    <CardHeader>
                      <CardTitle>Suited to — extra labels</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ProductApplications productId={product.id} items={applications} />
                    </CardContent>
                  </Card>
                </ProductTabPanel>
              )}

              {!kawada && (
                <ProductTabPanel tab="specs">
                  <Card>
                    <CardHeader>
                      <CardTitle>Box contents</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ProductContent productId={product.id} items={contents} />
                    </CardContent>
                  </Card>
                </ProductTabPanel>
              )}

              <ProductTabPanel tab="media" className="grid gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Gallery</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ProductImages productId={product.id} images={gallery} />
                  </CardContent>
                </Card>

                {!kawada && (
                  <Card>
                    <CardHeader>
                      <CardTitle>3D models</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ProductModels3D productId={product.id} models={models3d} />
                    </CardContent>
                  </Card>
                )}
              </ProductTabPanel>
            </CorbelLand>

            <CorbelLand i={1} as="div" className="min-w-0 space-y-5 xl:sticky xl:top-20">
              <CompletenessBar completeness={completeness} />
              <HistoryCard entity="product" id={product.id} />
            </CorbelLand>
          </div>
        </ProductTabs>
      </LanguageScope>
    </div>
  );
}
