import { Plus } from "lucide-react";
import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { CorbelLand } from "@/components/corbel-dashboard";
import { PageHeader } from "@/components/shell/page-header";
import { LinkButton } from "@/components/ui/link-button";
import { getPublishState } from "@/lib/publish";
import { PublishBanner } from "@/components/shell/publish-banner";
import { getDictionary } from "@/lib/i18n";
import {
  CategoriesTable,
  type CategoryRow,
} from "@/components/categories/categories-table";

export default async function CategoriesPage() {
  const { tenantId, role } = await getTenantFromSession();
  const dict = await getDictionary();
  const publishState = await getPublishState(tenantId);
  const categories = await prisma.category.findMany({
    where: { tenantId },
    orderBy: { sortOrder: "asc" },
    include: {
      _count: { select: { products: true } },
      products: {
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true, model: true, published: true },
      },
    },
  });

  const rows: CategoryRow[] = categories.map((c) => ({
    id: c.id,
    label: c.label,
    slug: c.slug,
    productCount: c._count.products,
    products: c.products,
  }));

  return (
    <div className="corbel-stagger">
      <PublishBanner
        pendingCount={publishState.pendingCount}
        configured={publishState.configured}
        canPublish={role === "OWNER"}
      />
      <PageHeader
        eyebrow={dict.pages.categories.eyebrow}
        title={dict.pages.categories.title}
        description={dict.categories.subtitle}
        backHref="/products"
        backLabel={dict.nav.products}
        action={
          <LinkButton size="lg" className="h-11 rounded-full px-5 text-sm font-semibold shadow-md" href="/categories/new">
            <Plus className="size-4" /> {dict.actions.newCategory}
          </LinkButton>
        }
      />
      <CorbelLand i={0} as="div" className="cb-pane overflow-hidden p-4 sm:p-5">
        <CategoriesTable categories={rows} />
      </CorbelLand>
    </div>
  );
}
