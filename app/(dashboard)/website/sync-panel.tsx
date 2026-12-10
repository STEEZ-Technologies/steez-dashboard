export function WebsiteSyncPanel({ zh }: {
  zh: boolean;
  canSync: boolean;
  configured: boolean;
  deployedAt: string | null;
  syncedAt: string | null;
  dashboardEditedAt: string | null;
  conflictCount: number;
  unmappedCount: number;
} ) {
  return <section className="mb-5 rounded-2xl border bg-card p-4 sm:p-5" aria-label="Website sync">
    <h2 className="font-semibold">{zh ? "网站同步已暂停" : "Website sync paused"}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{zh ? "正在修复文字映射。自动文字同步已停用。" : "Copy mapping is being repaired. Automatic copy sync is disabled."}</p>
  </section>;
}
