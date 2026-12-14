import { notFound } from "next/navigation";
import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/shell/page-header";
import { CorbelLand } from "@/components/corbel-dashboard";
import { GoogleIntegration } from "@/components/analytics/google-integration";
import { googleOAuthConfigured } from "@/lib/google-analytics";

const ERROR_COPY: Record<string, string> = {
  google_not_configured: "Google OAuth client is not configured yet.",
  google_consent_denied: "Google account access was cancelled.",
  google_state_invalid: "Connection expired or could not be verified. Start again.",
  google_refresh_token_missing: "Google did not return a refresh token. Reconnect and approve offline access.",
  google_connection_failed: "Google connection failed. Check OAuth settings and try again.",
};

export default async function GoogleAnalyticsPage({ searchParams }: { searchParams: Promise<{ connected?: string; error?: string }> }) {
  const session = await getTenantFromSession();
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: session.tenantId }, select: { slug: true } });
  if (tenant.slug !== "komibright") notFound();
  const [connection, query] = await Promise.all([
    prisma.googleAnalyticsConnection.findUnique({ where: { tenantId: session.tenantId }, select: { googleEmail: true } }),
    searchParams,
  ]);
  const oauthError = query.error ? ERROR_COPY[query.error] ?? "Google connection failed." : undefined;
  const configurationError = !googleOAuthConfigured() ? "OAuth credentials still need setup in Google Cloud." : undefined;

  return <div className="corbel-stagger">
    <PageHeader eyebrow="KomiBright · Search & traffic" title="Google Analytics" description="GA4 traffic and Google Search Console performance, read-only." />
    <div className="mt-6 grid gap-6">
      {configurationError && !connection && <p className="rounded-2xl bg-amber-50/80 px-5 py-4 text-sm text-amber-900">{configurationError}</p>}
      <CorbelLand i={0} as="div">
        <GoogleIntegration connected={Boolean(connection)} email={connection?.googleEmail} canManage={session.role === "OWNER"} initialError={oauthError} />
      </CorbelLand>
      {query.connected === "1" && <p role="status" className="text-sm text-emerald-800">Google account connected. Choose KomiBright properties below.</p>}
    </div>
  </div>;
}
