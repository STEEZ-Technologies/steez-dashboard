import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { getDictionary } from "@/lib/i18n";
import { CorbelLand } from "@/components/corbel-dashboard";
import { PageHeader } from "@/components/shell/page-header";
import { ALL_EDIT_LANGS, LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { OfficeForm } from "@/components/company/OfficeForm";
import { createOffice } from "../../actions";

export default async function NewOfficePage() {
  const { tenantId, role } = await getTenantFromSession();
  const dict = await getDictionary();
  const t = dict.company;
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { slug: true } });
  const canEdit = role === "OWNER";
  return (
    <div className="corbel-stagger">
      <PageHeader title={t.newTitle} backHref="/company" backLabel={t.title} />
      <CorbelLand i={0} as="div">
        {!canEdit && <p className="mb-4 text-sm text-muted-foreground">{t.readOnly}</p>}
        <LanguageScope langs={tenant.slug === "komibright" ? ALL_EDIT_LANGS : undefined}>
          <LanguageTabs />
          <OfficeForm action={createOffice} submitLabel={t.newOffice} canEdit={canEdit} />
        </LanguageScope>
      </CorbelLand>
    </div>
  );
}
