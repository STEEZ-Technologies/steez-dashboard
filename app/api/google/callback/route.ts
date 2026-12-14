import { NextRequest, NextResponse } from "next/server";
import { getTenantFromSession } from "@/lib/tenant";
import { consumeGoogleOAuthState, encryptGoogleToken, exchangeGoogleCode, googleOAuthConfigured, googleUserEmail } from "@/lib/google-analytics";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  const base = request.nextUrl.origin;
  const returnTo = (error: string) => NextResponse.redirect(new URL(`/google?error=${encodeURIComponent(error)}`, base));
  const { tenantId } = await getTenantFromSession();
  const query = request.nextUrl.searchParams;
  if (!googleOAuthConfigured()) return returnTo("google_not_configured");
  if (query.has("error")) return returnTo("google_consent_denied");
  const code = query.get("code");
  if (!code || !(await consumeGoogleOAuthState(query.get("state"), tenantId))) return returnTo("google_state_invalid");

  try {
    const token = await exchangeGoogleCode(code);
    const email = await googleUserEmail(token.access_token);
    const current = await prisma.googleAnalyticsConnection.findUnique({ where: { tenantId } });
    const refreshTokenEncrypted = token.refresh_token
      ? encryptGoogleToken(token.refresh_token)
      : current?.refreshTokenEncrypted;
    if (!refreshTokenEncrypted) return returnTo("google_refresh_token_missing");
    await prisma.googleAnalyticsConnection.upsert({
      where: { tenantId },
      create: {
        tenantId,
        googleEmail: email,
        refreshTokenEncrypted,
        accessTokenEncrypted: encryptGoogleToken(token.access_token),
        accessTokenExpiresAt: new Date(Date.now() + Number(token.expires_in ?? 3600) * 1000),
      },
      update: {
        googleEmail: email,
        refreshTokenEncrypted,
        accessTokenEncrypted: encryptGoogleToken(token.access_token),
        accessTokenExpiresAt: new Date(Date.now() + Number(token.expires_in ?? 3600) * 1000),
      },
    });
    return NextResponse.redirect(new URL("/google?connected=1", base));
  } catch (error) {
    console.error("Google OAuth callback failed", error);
    return returnTo("google_connection_failed");
  }
}
