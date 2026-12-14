import { CorbelLand } from "@/components/corbel-dashboard";
import { VideoForm } from "@/components/resources/VideoForm";
import { PageHeader } from "@/components/shell/page-header";
import { LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { getDictionary } from "@/lib/i18n";
import { createVideo } from "../actions";

export default async function NewVideoPage() {
  const dict = await getDictionary();
  const t = dict.videos;
  return (
    <div className="corbel-stagger">
      <PageHeader title={t.newTitle} backHref="/resources" backLabel={dict.nav.resources} />
      <CorbelLand i={0} as="div">
        <LanguageScope>
          <LanguageTabs />
          <VideoForm action={createVideo} submitLabel={t.create} />
        </LanguageScope>
      </CorbelLand>
    </div>
  );
}
