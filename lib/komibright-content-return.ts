import { prisma } from "@/lib/db";

export async function contentReturnPath(tenantId: string, section: "news" | "resources") {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { slug: true } });
  if (tenant?.slug !== "komibright") return section === "news" ? "/news" : "/resources";
  return section === "news" ? "/website/komibright/news" : "/website/komibright/information";
}
