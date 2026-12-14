import { CorbelLand } from "@/components/corbel-dashboard";
import { ArticleForm } from "@/components/news/ArticleForm";
import { PageHeader } from "@/components/shell/page-header";
import { LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { createArticle } from "../actions";

export default function NewArticlePage() {
  return (
    <div className="corbel-stagger">
      <PageHeader eyebrow="Catalog" title="New article" backHref="/news" backLabel="News" />
      <CorbelLand i={0} as="div">
        <LanguageScope>
          <LanguageTabs />
          <ArticleForm action={createArticle} submitLabel="Create article" />
        </LanguageScope>
      </CorbelLand>
    </div>
  );
}
