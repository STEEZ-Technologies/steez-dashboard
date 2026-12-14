import { getLocale } from "@/lib/i18n";
import { KawadaEditorChrome } from "./[page]/kawada-editor-nav";

export default async function WebsiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const zh = locale === "zh";
  return (
    <KawadaEditorChrome zh={zh} defaultLang={zh ? "zh" : "en"}>
      {children}
    </KawadaEditorChrome>
  );
}
