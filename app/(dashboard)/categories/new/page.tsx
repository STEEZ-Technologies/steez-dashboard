import { CategoryForm } from "@/components/categories/CategoryForm";
import { CorbelLand } from "@/components/corbel-dashboard";
import { PageHeader } from "@/components/shell/page-header";
import { createCategory } from "../actions";

export default function NewCategoryPage() {
  return (
    <div className="corbel-stagger">
      <PageHeader eyebrow="Catalog" title="New category" backHref="/categories" backLabel="Categories" />
      <CorbelLand i={0} as="div">
        <CategoryForm action={createCategory} submitLabel="Create category" />
      </CorbelLand>
    </div>
  );
}
