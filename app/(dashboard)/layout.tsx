import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { Suspense } from "react";
import { getDictionary, getLocale } from "@/lib/i18n";
import { I18nProvider } from "@/lib/i18n/provider";
import { isSuperAdmin, PLATFORM_TENANT_SLUG } from "@/lib/super-admin";
import { ActingBanner } from "@/components/shell/acting-banner";
import { FlashToast } from "@/components/shell/flash-toast";
import { CorbelWorkspace } from "@/components/corbel-dashboard";
import { kawadaTheme } from "./kawada-theme";
import { komibrightTheme } from "./komibright-theme";

export default async function DashboardLayout({children}: {children: React.ReactNode}) {
  const user = await getTenantFromSession();
  const [tenant, dict, locale, newLeadCount, profile] = await Promise.all([
    prisma.tenant.findUniqueOrThrow({where:{id:user.tenantId}}), getDictionary(), getLocale(),
    prisma.lead.count({where:{tenantId:user.tenantId,status:"NEW"}}),
    prisma.user.findUnique({where:{id:user.id},select:{name:true}}),
  ]);
  return <I18nProvider dict={dict} locale={locale}>
    {tenant.slug === "kawada" && <style>{kawadaTheme}</style>}
    {tenant.slug === "komibright" && <style>{komibrightTheme}</style>}
    <CorbelWorkspace tenantName={tenant.name} tenantSlug={tenant.slug} ownerName={profile?.name ?? user.email ?? "Owner"} role={user.role} locale={locale} newLeadCount={newLeadCount} isSuperAdmin={isSuperAdmin(user.email)} isPlatformWorkspace={tenant.slug === PLATFORM_TENANT_SLUG}>
      {user.actingAs && <ActingBanner tenantName={tenant.name}/>}
      {children}
      <Suspense><FlashToast/></Suspense>
    </CorbelWorkspace>
  </I18nProvider>;
}
