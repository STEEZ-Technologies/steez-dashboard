"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CloudUpload, Loader2 } from "lucide-react";
import { toast } from "sonner";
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
  const [pending, startTransition] = useTransition();

  if (!canPublish) return null;

  function handlePublish() {
    if (!configured) {
      toast.info(
        zh
          ? "部署钩子尚未在管理后台配置，请先在 /admin 连接网站部署链接。"
          : t.notConfigured,
      );
      return;
    }
    startTransition(async () => {
      const err = await publishToLive();
      if (err === "NOT_CONFIGURED") toast.error(t.notConfigured);
      else if (err) toast.error(err);
      else {
        toast.success(t.published);
        router.refresh();
      }
    });
  }

  return (
    <button
      type="button"
      onClick={handlePublish}
      disabled={pending}
      className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-60"
    >
      {pending ? (
        <Loader2 size={15} className="animate-spin" aria-hidden="true" />
      ) : (
        <CloudUpload size={15} aria-hidden="true" />
      )}
      <span>
        {pending
          ? t.publishing
          : zh
            ? "发布更改"
            : "Publish changes"}
      </span>
      {pendingCount > 0 && !pending && (
        <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-foreground/20 px-1.5 text-[11px] font-bold tabular-nums">
          {pendingCount}
        </span>
      )}
    </button>
  );
}
