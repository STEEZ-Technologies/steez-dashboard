import { prisma } from "@/lib/db";
import { sanitizeContentReturn } from "@/lib/content-return-url";

export { appendFlash, sanitizeContentReturn, withReturnTo } from "@/lib/content-return-url";

export async function contentReturnPath(
  tenantId: string,
  section: "news" | "resources" | "company" | "homepage",
  override?: FormDataEntryValue | string | null,
) {
  const safe = sanitizeContentReturn(override);
  if (safe) return safe;
  if (section === "company") return "/company";
  if (section === "homepage") return "/homepage";
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { slug: true } });
  if (tenant?.slug !== "komibright") return section === "news" ? "/news" : "/resources";
  return section === "news" ? "/website/komibright/news" : "/website/komibright/information";
}
