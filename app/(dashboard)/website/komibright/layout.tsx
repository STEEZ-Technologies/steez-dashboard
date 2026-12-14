import { getLocale } from "@/lib/i18n";
import { KomibrightEditorChrome } from "./[page]/editor-nav";

export default async function KomibrightWebsiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const zh = locale === "zh";
  return (
    <KomibrightEditorChrome zh={zh} defaultLang={zh ? "zh" : "en"}>
      {children}
    </KomibrightEditorChrome>
  );
}
