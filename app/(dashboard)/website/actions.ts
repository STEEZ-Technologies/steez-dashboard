"use server";

import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";

export async function queueKawadaCopySync() {
  const session = await getTenantFromSession();
  if (session.role !== "OWNER") return "Only owners can sync the website";
  const tenant = await prisma.tenant.findUniqueOrThrow({
    where: { id: session.tenantId },
    select: { slug: true, deployHookUrl: true },
  });
  if (tenant.slug !== "kawada") return "This sync is only available for Kawada";
  if (!tenant.deployHookUrl) return "NOT_CONFIGURED";
  try {
    const response = await fetch(tenant.deployHookUrl, { method: "POST", cache: "no-store" });
    return response.ok ? undefined : `Site build hook returned ${response.status}`;
  } catch {
    return "Could not reach the site build hook";
  }
}
