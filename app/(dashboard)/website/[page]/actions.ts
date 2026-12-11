"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import copyBaseline from "@/lib/kawada-copy-baseline.json";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { isFixedWebsiteText, websiteTextLimit } from "@/lib/kawada-editor";
import { restoreWebsiteCopy, saveWebsiteCopy, type WebsiteCopyEdit, type WebsiteCopyRestore } from "@/lib/website-copy-history";
import { websitePage } from "./content";

function validVersion(version: number) {
  return Number.isInteger(version) && version >= 0 && version < 2147483647;
}

function validEdit(edit: WebsiteCopyEdit) {
  return validVersion(edit.version) && typeof edit.original === "string" && typeof edit.text === "string"
    && Boolean(edit.text.trim()) && edit.text.trim().length <= websiteTextLimit(edit.original);
}

export async function changeCopy(page: string, language: string, position: number, form: FormData) {
  const { where, actor } = await websitePage(page, language);
  const original = form.get("original");
  const versionValue = form.get("version");
  const version = typeof versionValue === "string" && versionValue !== "" ? Number(versionValue) : NaN;
  const text = form.get("text");
  const operation = form.get("operation");
  const removing = operation === "remove";
  const resetting = operation === "reset";
  const returnView = form.get("returnView") === "live" ? "live" : "sections";
  const editor = returnView === "live"
    ? `/website/${page}?lang=${language}`
    : `/website/${page}?lang=${language}&view=sections`;
  const finish = (status: string) => redirect(status === "removed"
    ? `/website/${page}?lang=${language}&history=removed&status=removed#page-history`
    : `${editor}&status=${status}&selected=${position}#field-${position}`);
  if (!Number.isInteger(position) || isFixedWebsiteText(page, position)) return finish("protected");
  if (typeof original !== "string" || !validVersion(version)) return finish("conflict");
  let nextText: string | null = null;
  if (resetting) {
    const pageBaseline = copyBaseline[`${page}/${language}` as keyof typeof copyBaseline] as Record<string, string> | undefined;
    const baseText = pageBaseline?.[String(position)];
    if (typeof baseText !== "string") return finish("conflict");
    nextText = baseText;
  } else if (!removing) {
    if (typeof text !== "string" || !validEdit({ position, original, text, version })) {
      return finish("length");
    }
    nextText = text.trim();
  }
  const result = await saveWebsiteCopy(prisma, where, actor, [{
    position, expected: { text: original, version }, after: nextText,
  }]);
  if (result === "saved") {
    await logAudit({
      action: removing ? "websiteCopy.remove" : resetting ? "websiteCopy.reset" : "websiteCopy.update",
      entity: "websiteCopy",
      entityId: `${page}/${language}/${position}`,
    });
  }
  revalidatePath(`/website/${page}`);
  finish(result === "saved" && removing ? "removed" : result === "saved" && resetting ? "reset" : result);
}

export async function saveVisualCopy(page: string, language: string, edits: WebsiteCopyEdit[]) {
  const { where, actor } = await websitePage(page, language);
  if (!Array.isArray(edits) || !edits.length || edits.length > 250) return "invalid";
  const positions = new Set<number>();
  for (const edit of edits) {
    if (!edit || !Number.isInteger(edit.position) || positions.has(edit.position)
      || isFixedWebsiteText(page, edit.position) || !validEdit(edit)) return "invalid";
    positions.add(edit.position);
  }
  const result = await saveWebsiteCopy(prisma, where, actor, edits.map(({ position, original, text, version }) => ({
    position, expected: { text: original, version }, after: text.trim(),
  })));
  if (result === "saved") {
    await logAudit({
      action: "websiteCopy.update", entity: "websiteCopy", entityId: `${page}/${language}`,
      detail: [...positions].join(", "),
    });
    revalidatePath(`/website/${page}`);
  }
  return result;
}

export async function restoreCopy(page: string, language: string, restore: WebsiteCopyRestore) {
  const { where, actor } = await websitePage(page, language);
  if (!restore || typeof restore.revisionId !== "string" || !Number.isInteger(restore.position)
    || isFixedWebsiteText(page, restore.position) || !restore.expected || !validVersion(restore.expected.version)
    || (restore.expected.text !== null && typeof restore.expected.text !== "string")) return "invalid";
  const result = await restoreWebsiteCopy(prisma, where, actor, restore);
  if (result === "saved") {
    await logAudit({
      action: "websiteCopy.restore", entity: "websiteCopy", entityId: `${page}/${language}/${restore.position}`,
    });
    revalidatePath(`/website/${page}`);
  }
  return result;
}
