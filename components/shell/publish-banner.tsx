"use client";

import Link from "next/link";
import { CloudUpload, TriangleAlert } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { toast } from "@/components/liquid-glass/glass-toast";
import { publishToLive } from "@/app/(dashboard)/actions";
import { useT } from "@/lib/i18n/provider";

/**
 * Shown wherever catalog edits happen. Without this, a client edits a product,
 * sees no change on their live static site, and assumes the tool is broken.
 */
export function PublishBanner({
  pendingCount,
  configured,
  canPublish,
}: {
  pendingCount: number;
  configured: boolean;
  canPublish: boolean;
}) {
  const { dict, locale } = useT();
  const t = dict.publish;

  if (pendingCount === 0) return null;

  async function publish() {
    const err = await publishToLive();
    if (err === "NOT_CONFIGURED") {
      toast.error(t.notConfigured);
      throw new Error(err);
    }
    if (err) {
      toast.error(err);
      throw new Error(err);
    }
    toast.success(t.published);
  }

  return (
    <div className="cb-pane mb-4 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-[var(--cb-text)]">
      <TriangleAlert className="size-4 shrink-0 text-[var(--gold)]" />
      <p className="text-sm">
        <span className="font-semibold tabular-nums">{pendingCount}</span>{" "}
        {pendingCount === 1 ? t.pendingOne : t.pendingOther}
      </p>
      <div className="ml-auto flex items-center gap-2">
        <Link href="/preview" className="text-sm font-medium underline">
          {t.previewChanges}
        </Link>
        {configured ? (
          canPublish ? (
            <ActionButton
              variant="primary"
              size="sm"
              icon={<CloudUpload />}
              pendingLabel={t.publishing}
              successLabel={locale === "zh" ? "已发布" : "Published"}
              resetAfter={2500}
              onAction={publish}
            >
              {t.publishNow}
            </ActionButton>
          ) : null
        ) : (
          <span className="text-sm text-muted-foreground">{t.notConfigured}</span>
        )}
      </div>
    </div>
  );
}
