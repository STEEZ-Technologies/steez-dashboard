import { CorbelLand } from "@/components/corbel-dashboard";
import { EventForm } from "@/components/news/EventForm";
import { PageHeader } from "@/components/shell/page-header";
import { LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { getDictionary } from "@/lib/i18n";
import { createNewsEvent } from "../actions";

export default async function NewEventPage() {
  const dict = await getDictionary();
  const t = dict.newsEvents;
  return (
    <div className="corbel-stagger">
      <PageHeader title={t.newTitle} backHref="/news" backLabel={dict.nav.news} />
      <CorbelLand i={0} as="div">
        <LanguageScope>
          <LanguageTabs />
          <EventForm action={createNewsEvent} submitLabel={t.create} />
        </LanguageScope>
      </CorbelLand>
    </div>
  );
}
