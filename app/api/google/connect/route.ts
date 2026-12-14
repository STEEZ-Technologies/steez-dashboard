import { NextResponse } from "next/server";
import { getTenantFromSession } from "@/lib/tenant";
import { createGoogleAuthorizationUrl, googleOAuthConfigured } from "@/lib/google-analytics";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  const { tenantId } = await getTenantFromSession();
  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { slug: true } });
  if (tenant.slug !== "komibright") return NextResponse.json({ error: "Google reporting is only enabled for KomiBright." }, { status: 404 });
  if (!googleOAuthConfigured()) return NextResponse.redirect(new URL("/google?error=google_not_configured", request.url));
  return NextResponse.redirect(await createGoogleAuthorizationUrl(tenantId));
}
