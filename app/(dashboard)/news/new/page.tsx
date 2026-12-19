import { CorbelLand } from "@/components/corbel-dashboard";
import { ArticleForm } from "@/components/news/ArticleForm";
import { PageHeader } from "@/components/shell/page-header";
import { LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { getDictionary } from "@/lib/i18n";
import { sanitizeContentReturn } from "@/lib/content-return-url";
import { createArticle } from "../actions";

export default async function NewArticlePage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const [{ returnTo: rawReturnTo }, dict] = await Promise.all([searchParams, getDictionary()]);
  const returnTo = sanitizeContentReturn(rawReturnTo);
  return (
    <div className="corbel-stagger">
      <PageHeader
        eyebrow={dict.pages.news.eyebrow}
        title={dict.actions.newArticle}
        backHref={returnTo ?? "/news"}
        backLabel={returnTo?.startsWith("/content") ? dict.nav.content : dict.nav.news}
      />
      <CorbelLand i={0} as="div">
        <LanguageScope>
          <LanguageTabs />
          <ArticleForm action={createArticle} submitLabel={dict.actions.newArticle} returnTo={returnTo} />
        </LanguageScope>
      </CorbelLand>
    </div>
  );
}
