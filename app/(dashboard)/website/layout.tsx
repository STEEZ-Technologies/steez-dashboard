import { Monitor, FileText, Package } from "lucide-react";
import { getLocale } from "@/lib/i18n";
import { getTenantFromSession } from "@/lib/tenant";
import { getPublishState } from "@/lib/publish";
import { LinkButton } from "@/components/ui/link-button";
import { KawadaEditorChrome } from "./[page]/kawada-editor-nav";

export default async function WebsiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ tenantId, role }, locale] = await Promise.all([
    getTenantFromSession(),
    getLocale(),
  ]);
  const publishState = await getPublishState(tenantId);
  const zh = locale === "zh";
  return (
    <>
      <section
        aria-label={zh ? "网站编辑器仅支持桌面端" : "Website editor requires desktop"}
        className="cb-pane mx-auto my-6 flex max-w-lg flex-col items-center gap-4 p-6 text-center lg:hidden"
      >
        <span className="grid size-12 place-items-center rounded-2xl bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
          <Monitor className="size-6" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight">
            {zh ? "网站编辑器仅支持桌面端" : "Website editor is available on desktop"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {zh
              ? "请在电脑等更大屏幕上打开后台以可视化编辑网站页面。在手机端，您仍可直接管理资讯、资料、公司信息和产品。"
              : "Open the dashboard on a larger screen to visually edit website pages. On mobile, you can still manage articles, events, resources, company details, and products."}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <LinkButton href="/content" className="h-10 rounded-full px-5 text-sm font-semibold">
            <FileText className="size-4" />
            {zh ? "前往内容管理" : "Go to Content"}
          </LinkButton>
          <LinkButton href="/products" variant="outline" className="h-10 rounded-full px-5 text-sm font-semibold">
            <Package className="size-4" />
            {zh ? "前往产品" : "Go to Products"}
          </LinkButton>
        </div>
      </section>

      <div className="hidden lg:block">
        <KawadaEditorChrome
          zh={zh}
          defaultLang={zh ? "zh" : "en"}
          pendingCount={publishState.pendingCount}
          publishConfigured={publishState.configured}
          canPublish={role === "OWNER"}
        >
          {children}
        </KawadaEditorChrome>
      </div>
    </>
  );
}
