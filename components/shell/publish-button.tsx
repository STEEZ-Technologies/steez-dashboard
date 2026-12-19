"use client";

import { useRouter } from "next/navigation";
import { CloudUpload } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { toast } from "@/components/liquid-glass/glass-toast";
import { publishToLive } from "@/app/(dashboard)/actions";
import { useT } from "@/lib/i18n/provider";

export function PublishButton({
  pendingCount,
  configured,
  canPublish,
  zh,
}: {
  pendingCount: number;
  configured: boolean;
  canPublish: boolean;
  zh?: boolean;
}) {
  const { dict } = useT();
  const t = dict.publish;
  const router = useRouter();

  if (!canPublish) return null;

  async function handlePublish() {
    if (!configured) {
      toast.info(
        zh
          ? "部署钩子尚未在管理后台配置，请先在 /admin 连接网站部署链接。"
          : t.notConfigured,
      );
      throw new Error("NOT_CONFIGURED");
    }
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
    router.refresh();
  }

  return (
    <ActionButton
      variant="primary"
      size="md"
      icon={<CloudUpload />}
      pendingLabel={t.publishing}
      successLabel={zh ? "已发布" : "Published"}
      resetAfter={2500}
      onAction={handlePublish}
    >
      <span className="inline-flex items-center gap-1.5">
        <span>{zh ? "发布更改" : "Publish changes"}</span>
        {pendingCount > 0 && (
          <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-current/20 px-1.5 text-[11px] font-bold tabular-nums">
            {pendingCount}
          </span>
        )}
      </span>
    </ActionButton>
  );
}
