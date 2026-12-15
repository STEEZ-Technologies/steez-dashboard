import { getLocale } from "@/lib/i18n";
import { getTenantFromSession } from "@/lib/tenant";
import { getPublishState } from "@/lib/publish";
import { KomibrightEditorChrome } from "./[page]/editor-nav";

export default async function KomibrightWebsiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ tenantId, role }, locale] = await Promise.all([
    getTenantFromSession(),
    getLocale(),
  ]);
  const publishState = await getPublishState(tenantId);
  const zh = locale === "zh";
  return (
    <KomibrightEditorChrome
      zh={zh}
      defaultLang={zh ? "zh" : "en"}
      pendingCount={publishState.pendingCount}
      publishConfigured={publishState.configured}
      canPublish={role === "OWNER"}
    >
      {children}
    </KomibrightEditorChrome>
  );
}
