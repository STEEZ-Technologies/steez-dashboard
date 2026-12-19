import { notFound } from "next/navigation";
import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { getPublicUrl } from "@/lib/oss";
import { CorbelLand } from "@/components/corbel-dashboard";
import { EventForm } from "@/components/news/EventForm";
import { PageHeader } from "@/components/shell/page-header";
import { LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { getDictionary, getLocale } from "@/lib/i18n";
import { sanitizeContentReturn } from "@/lib/content-return-url";
import { updateNewsEvent } from "../../actions";

const isoDay = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export default async function EditEventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const [{ id }, { returnTo: rawReturnTo }] = await Promise.all([params, searchParams]);
  const returnTo = sanitizeContentReturn(rawReturnTo);
  const { tenantId } = await getTenantFromSession();
  const event = await prisma.newsEvent.findFirst({ where: { id, tenantId } });
  if (!event) notFound();
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const t = dict.newsEvents;

  return (
    <div className="corbel-stagger">
      <PageHeader
        title={t.editTitle}
        description={locale === "zh" && event.titleZh ? event.titleZh : event.titleEn}
        backHref={returnTo ?? "/news"}
        backLabel={returnTo?.startsWith("/content") ? dict.nav.content : dict.nav.news}
      />
      <CorbelLand i={0} as="div">
        <LanguageScope>
          <LanguageTabs />
          <EventForm
            action={updateNewsEvent.bind(null, event.id)}
            submitLabel={dict.actions.saveChanges}
            returnTo={returnTo}
            defaultImageUrl={event.imagePath ? getPublicUrl(event.imagePath) : undefined}
            defaultValues={{
              slug: event.slug,
              kind: event.kind,
              titleEn: event.titleEn,
              titleZh: event.titleZh ?? "",
              placeEn: event.placeEn ?? "",
              placeZh: event.placeZh ?? "",
              booth: event.booth ?? "",
              dating: event.dating,
              startDate: isoDay(event.startDate),
              endDate: isoDay(event.endDate),
              year: event.year ? String(event.year) : "",
              imagePath: event.imagePath ?? "",
              imageAltEn: event.imageAltEn ?? "",
              imageAltZh: event.imageAltZh ?? "",
              published: event.published,
            }}
          />
        </LanguageScope>
      </CorbelLand>
    </div>
  );
}
