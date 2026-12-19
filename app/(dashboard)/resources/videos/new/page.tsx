import { CorbelLand } from "@/components/corbel-dashboard";
import { VideoForm } from "@/components/resources/VideoForm";
import { PageHeader } from "@/components/shell/page-header";
import { LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { getDictionary } from "@/lib/i18n";
import { sanitizeContentReturn } from "@/lib/content-return-url";
import { createVideo } from "../actions";

export default async function NewVideoPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const [{ returnTo: rawReturnTo }, dict] = await Promise.all([searchParams, getDictionary()]);
  const returnTo = sanitizeContentReturn(rawReturnTo);
  const t = dict.videos;
  return (
    <div className="corbel-stagger">
      <PageHeader
        title={t.newTitle}
        backHref={returnTo ?? "/resources"}
        backLabel={returnTo?.startsWith("/content") ? dict.nav.content : dict.nav.resources}
      />
      <CorbelLand i={0} as="div">
        <LanguageScope>
          <LanguageTabs />
          <VideoForm action={createVideo} submitLabel={t.create} returnTo={returnTo} />
        </LanguageScope>
      </CorbelLand>
    </div>
  );
}
