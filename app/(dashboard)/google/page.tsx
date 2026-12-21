import { notFound } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { getDictionary } from "@/lib/i18n";
import { PageHeader } from "@/components/shell/page-header";
import { CorbelLand } from "@/components/corbel-dashboard";
import { GoogleIntegration } from "@/components/analytics/google-integration";
import { googleOAuthConfigured } from "@/lib/google-analytics";

export default async function GoogleAnalyticsPage({ searchParams }: { searchParams: Promise<{ connected?: string; error?: string }> }) {
  const [session, dict] = await Promise.all([getTenantFromSession(), getDictionary()]);
  const g = dict.google;
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: session.tenantId }, select: { slug: true } });
  if (tenant.slug !== "komibright") notFound();
  const [connection, query] = await Promise.all([
    prisma.googleAnalyticsConnection.findUnique({ where: { tenantId: session.tenantId }, select: { googleEmail: true } }),
    searchParams,
  ]);
  const errorCopy: Record<string, string> = {
    google_not_configured: g.errNotConfigured,
    google_consent_denied: g.errConsentDenied,
    google_state_invalid: g.errStateInvalid,
    google_refresh_token_missing: g.errRefreshTokenMissing,
    google_connection_failed: g.errConnectionFailed,
  };
  const oauthError = query.error ? errorCopy[query.error] ?? g.errConnectionFallback : undefined;
  const configurationError = !googleOAuthConfigured() ? g.errConfigMissing : undefined;

  return <div className="corbel-stagger">
    <PageHeader eyebrow={g.eyebrow} title={g.title} description={g.description} />
    <div className="mt-5 grid gap-5">
      {configurationError && !connection && (
        <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--cb-warn-soft)] px-4 py-3 text-sm font-medium text-[var(--cb-warn)] shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--cb-warn)_24%,transparent)]">
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
          <span>{configurationError}</span>
        </div>
      )}
      <CorbelLand i={0} as="div">
        <GoogleIntegration connected={Boolean(connection)} email={connection?.googleEmail} canManage={session.role === "OWNER"} initialError={oauthError} />
      </CorbelLand>
      {query.connected === "1" && (
        <p role="status" className="text-sm font-medium text-[var(--cb-up)]">
          {g.connectedNotice}
        </p>
      )}
    </div>
  </div>;
}
