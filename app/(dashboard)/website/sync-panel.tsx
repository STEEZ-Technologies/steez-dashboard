"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { queueKawadaCopySync } from "./actions";

function dateLabel(value: string | null, zh: boolean) {
  if (!value) return zh ? "尚无记录" : "Not yet recorded";
  return new Intl.DateTimeFormat(zh ? "zh-CN" : "en", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Shanghai",
  }).format(new Date(value));
}

export function WebsiteSyncPanel({
  zh, canSync, configured, deployedAt, syncedAt, dashboardEditedAt, conflictCount, unmappedCount,
}: {
  zh: boolean;
  canSync: boolean;
  configured: boolean;
  deployedAt: string | null;
  syncedAt: string | null;
  dashboardEditedAt: string | null;
  conflictCount: number;
  unmappedCount: number;
}) {
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const [queued, setQueued] = useState(false);
  const labels = zh ? {
    title: "网站同步", deployed: "网站最近构建", synced: "最近双向同步", dashboard: "工作区最近修改",
    button: "立即同步", queued: "网站构建已排队。构建完成后时间会更新。", noHook: "尚未连接网站构建。",
    conflict: `有 ${conflictCount} 项内容两边都改过，保留在工作区并等待处理。`,
    unmapped: `${unmappedCount} 项文字暂时无法映射到页面位置。`,
  } : {
    title: "Website sync", deployed: "Website last built", synced: "Last two-way sync", dashboard: "Dashboard last edited",
    button: "Sync now", queued: "Website build queued. Times update when build finishes.", noHook: "Website build hook is not connected.",
    conflict: `${conflictCount} fields changed on both sides. Dashboard versions were kept for review.`,
    unmapped: `${unmappedCount} fields could not be mapped to a page position yet.`,
  };

  function sync() {
    startTransition(async () => {
      const error = await queueKawadaCopySync();
      if (error === "NOT_CONFIGURED") toast.error(labels.noHook);
      else if (error) toast.error(error);
      else {
        setQueued(true);
        toast.success(labels.queued);
        router.refresh();
      }
    });
  }

  return <section className="mb-5 rounded-2xl border bg-card p-4 sm:p-5" aria-label={labels.title}>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 className="font-semibold">{labels.title}</h2>
        <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-3">
          <div><dt className="text-muted-foreground">{labels.deployed}</dt><dd>{dateLabel(deployedAt, zh)}</dd></div>
          <div><dt className="text-muted-foreground">{labels.synced}</dt><dd>{dateLabel(syncedAt, zh)}</dd></div>
          <div><dt className="text-muted-foreground">{labels.dashboard}</dt><dd>{dateLabel(dashboardEditedAt, zh)}</dd></div>
        </dl>
      </div>
      {canSync && <button type="button" onClick={sync} disabled={busy || !configured} title={!configured ? labels.noHook : undefined}
        className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60">
        <RefreshCw size={16} className={busy ? "animate-spin" : ""}/>{labels.button}
      </button>}
      {!configured && <p className="text-sm text-muted-foreground">{labels.noHook}</p>}
    </div>
    {queued && <p role="status" className="mt-3 text-sm text-muted-foreground">{labels.queued}</p>}
    {conflictCount > 0 && <p role="alert" className="mt-3 text-sm text-amber-700">{labels.conflict}</p>}
    {unmappedCount > 0 && <p role="status" className="mt-2 text-sm text-muted-foreground">{labels.unmapped}</p>}
  </section>;
}
