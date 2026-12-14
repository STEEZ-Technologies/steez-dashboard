"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/app/generated/prisma/client";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { isKomibrightLanguage, isKomibrightEditablePage } from "@/lib/komibright-website";
import { getTenantFromSession } from "@/lib/tenant";

type Edit = {
  page: string;
  language: string;
  position: number;
  original: string;
  expected: { text: string | null; version: number } | null;
  text: string;
};

export async function saveKomibrightCopy(edit: Edit): Promise<"saved" | "invalid" | "conflict"> {
  if (!edit || !isKomibrightEditablePage(edit.page) || !isKomibrightLanguage(edit.language)
    || !Number.isInteger(edit.position) || edit.position < 0 || edit.position > 10000
    || typeof edit.original !== "string" || !edit.original.trim() || edit.original.length > 4000
    || typeof edit.text !== "string" || !edit.text.trim() || edit.text.length > 5000
    || (edit.expected !== null && (!Number.isInteger(edit.expected?.version)
      || edit.expected.version < 1 || typeof edit.expected.text !== "string"))) return "invalid";
  const actor = await getTenantFromSession();
  const tenant = await prisma.tenant.findUnique({ where: { id: actor.tenantId }, select: { slug: true } });
  if (tenant?.slug !== "komibright") return "invalid";
  const key = { tenantId: actor.tenantId, page: edit.page, language: edit.language, position: edit.position };
  const after = edit.text.trim();
  try {
    await prisma.$transaction(async tx => {
      const row = await tx.websiteCopy.findUnique({ where: { tenantId_page_language_position: key } });
      const first = await tx.websiteCopyRevision.findFirst({
        where: key, orderBy: { version: "asc" }, select: { before: true },
      });
      if (row) {
        if (!edit.expected || row.version !== edit.expected.version || row.text !== edit.expected.text
          || first?.before !== edit.original) throw new Error("Copy conflict");
        if (row.text === after) return;
        const changed = await tx.websiteCopy.updateMany({
          where: { ...key, version: row.version, text: row.text },
          data: { text: after, version: { increment: 1 } },
        });
        if (changed.count !== 1) throw new Error("Copy conflict");
        await tx.websiteCopyRevision.create({ data: {
          ...key, version: row.version + 1, action: after === edit.original ? "reset" : "update",
          before: row.text, after, userId: actor.id, userEmail: actor.email,
        } });
      } else {
        if (edit.expected || first) throw new Error("Copy conflict");
        await tx.websiteCopy.create({ data: { ...key, text: after, version: 1 } });
        await tx.websiteCopyRevision.create({ data: {
          ...key, version: 1, action: "update", before: edit.original, after,
          userId: actor.id, userEmail: actor.email,
        } });
      }
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) return "conflict";
    if (error instanceof Error && error.message === "Copy conflict") return "conflict";
    throw error;
  }
  await logAudit({ action: after === edit.original ? "websiteCopy.reset" : "websiteCopy.update",
    entity: "websiteCopy", entityId: `komibright/${edit.page}/${edit.language}/${edit.position}` });
  revalidatePath(`/website/komibright/${edit.page}`);
  return "saved";
}
