import { CorbelLand } from "@/components/corbel-dashboard";
import { EventForm } from "@/components/news/EventForm";
import { PageHeader } from "@/components/shell/page-header";
import { LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { getDictionary } from "@/lib/i18n";
import { sanitizeContentReturn } from "@/lib/content-return-url";
import { createNewsEvent } from "../actions";

export default async function NewEventPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const [{ returnTo: rawReturnTo }, dict] = await Promise.all([searchParams, getDictionary()]);
  const returnTo = sanitizeContentReturn(rawReturnTo);
  const t = dict.newsEvents;
  return (
    <div className="corbel-stagger">
      <PageHeader
        title={t.newTitle}
        backHref={returnTo ?? "/news"}
        backLabel={returnTo?.startsWith("/content") ? dict.nav.content : dict.nav.news}
      />
      <CorbelLand i={0} as="div">
        <LanguageScope>
          <LanguageTabs />
          <EventForm action={createNewsEvent} submitLabel={t.create} returnTo={returnTo} />
        </LanguageScope>
      </CorbelLand>
    </div>
  );
}
