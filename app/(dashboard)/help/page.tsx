import { getDictionary, getLocale } from "@/lib/i18n";
import { PageHeader } from "@/components/shell/page-header";
import { HelpCenter } from "@/components/help/help-center";

/* Interactive help center: quick-start jump cards, live search, chapter tabs,
   step-by-step expandable guides with direct page links, and keyboard shortcuts. */
export default async function HelpPage() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const t = dict.manual;

  return (
    <div>
      <PageHeader title={t.title} description={t.subtitle} />
      <HelpCenter locale={locale} labels={{ tip: t.tip, warning: t.warning }} />
    </div>
  );
}
