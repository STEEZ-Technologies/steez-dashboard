import { CorbelLand } from "@/components/corbel-dashboard";
import { GuideForm } from "@/components/resources/GuideForm";
import { PageHeader } from "@/components/shell/page-header";
import { LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { getDictionary } from "@/lib/i18n";
import { sanitizeContentReturn } from "@/lib/content-return-url";
import { createGuide } from "../actions";

export default async function NewGuidePage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const [{ returnTo: rawReturnTo }, dict] = await Promise.all([searchParams, getDictionary()]);
  const returnTo = sanitizeContentReturn(rawReturnTo);
  return (
    <div className="corbel-stagger">
      <PageHeader
        eyebrow={dict.pages.resources.eyebrow}
        title={dict.actions.newGuide}
        backHref={returnTo ?? "/resources"}
        backLabel={returnTo?.startsWith("/content") ? dict.nav.content : dict.nav.resources}
      />
      <CorbelLand i={0} as="div">
        <LanguageScope>
          <LanguageTabs />
          <GuideForm action={createGuide} submitLabel={dict.actions.newGuide} returnTo={returnTo} />
        </LanguageScope>
      </CorbelLand>
    </div>
  );
}
