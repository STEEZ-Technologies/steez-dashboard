function dateLabel(value: string | null, zh: boolean) {
  if (!value) return zh ? "尚无记录" : "Not yet recorded";
  return new Intl.DateTimeFormat(zh ? "zh-CN" : "en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Shanghai",
  }).format(new Date(value));
}

export function WebsiteSyncPanel({
  zh,
  syncedAt,
  dashboardEditedAt,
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
  return (
    <section
      className="mb-5 rounded-2xl border bg-card p-4 sm:p-5"
      aria-label={zh ? "网站同步状态" : "Website sync status"}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold">
            {zh ? "已与 Kawada 网站内容同步" : "Synced with Kawada website"}
          </h2>
          <dl className="mt-2 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">
                {zh ? "最近从网站同步" : "Last synced from website"}
              </dt>
              <dd>{dateLabel(syncedAt, zh)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {zh ? "工作区最近修改" : "Dashboard last edited"}
              </dt>
              <dd>{dateLabel(dashboardEditedAt, zh)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
