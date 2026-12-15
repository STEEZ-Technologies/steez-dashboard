"use client";

import { useMemo, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Home } from "lucide-react";
import { motion } from "motion/react";
import { CorbelSegmented, EXPO, RiseTitle } from "@/components/corbel-dashboard";
import { PublishButton } from "@/components/shell/publish-button";
import { kawadaPages } from "@/lib/kawada-pages";

const KAWADA_LANGS: { id: string; label: string }[] = [
  { id: "en", label: "English" },
  { id: "zh", label: "中文" },
  { id: "es", label: "Español" },
];

export function KawadaEditorChrome({
  zh,
  defaultLang,
  pendingCount,
  publishConfigured,
  canPublish,
  children,
}: {
  zh: boolean;
  defaultLang: string;
  pendingCount: number;
  publishConfigured: boolean;
  canPublish: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pendingLang, setPendingLang] = useState<string | null>(null);

  const isKomibright = pathname.startsWith("/website/komibright");
  const slug = pathname.replace(/^\/website\/?/, "").split("/")[0] || "home";
  const isKawadaRoute = !isKomibright && kawadaPages.some(([id]) => id === slug);

  const rawLang = searchParams.get("lang");
  const language = rawLang && ["en", "zh", "es"].includes(rawLang) ? rawLang : defaultLang;
  const activeLang = isPending && pendingLang ? pendingLang : language;

  const languages = useMemo(() => KAWADA_LANGS, []);

  if (!isKawadaRoute) {
    return <>{children}</>;
  }

  const definition = kawadaPages.find(([id]) => id === slug);
  const pagePath = `/${activeLang}/${slug === "home" ? "" : slug + "/"}`;
  const liveUrl = `https://kawada.steez.digital${pagePath}`;

  const goLang = (nextLang: string) => {
    if (nextLang === language) return;
    setPendingLang(nextLang);
    startTransition(() => {
      router.push(`/website/${slug}?lang=${nextLang}`);
    });
  };

  const goHome = () => {
    setPendingLang(null);
    startTransition(() => {
      router.push(`/website/home?lang=${language}`);
    });
  };

  return (
    <section className="kawada-editor corbel-stagger mx-auto w-full min-w-0 space-y-5">
      <header className="space-y-3.5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <RiseTitle text={zh ? "网站编辑器" : "Website editor"} />
              {definition && (
                <span className="text-base font-medium text-muted-foreground">
                  · {definition[zh ? 2 : 1]}
                </span>
              )}
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {zh
                ? "直接在实时预览中浏览页面，点击任意文字或图片即可修改。"
                : "Navigate pages directly in the live preview and click any text or image to edit."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {slug !== "home" && (
              <button
                type="button"
                onClick={goHome}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cb-glass-2)] px-3.5 py-2 text-xs font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--cb-line-2)] transition-colors hover:bg-[var(--cb-glass-3)]"
              >
                <Home size={13} />
                {zh ? "返回首页" : "Home"}
              </button>
            )}
            <a
              href={liveUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-[var(--cb-glass-2)] px-4 py-2 text-sm font-semibold text-primary shadow-[inset_0_0_0_1px_var(--cb-line-2)] transition-colors hover:bg-[var(--cb-glass-3)]"
            >
              {zh ? "查看当前网站 ↗" : "View live page ↗"}
            </a>
            <PublishButton
              pendingCount={pendingCount}
              configured={publishConfigured}
              canPublish={canPublish}
              zh={zh}
            />
          </div>
        </div>

        <div className="cb-noscroll max-w-full overflow-x-auto">
          <CorbelSegmented<string>
            small
            tabs
            label={zh ? "内容语言" : "Content language"}
            items={languages}
            value={activeLang}
            onChange={goLang}
          />
        </div>
      </header>

      <motion.div
        key={`${slug}/${language}`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: isPending ? 0.55 : 1, y: isPending ? -3 : 0 }}
        transition={{ duration: 0.36, ease: EXPO }}
        className="min-w-0 space-y-5"
      >
        {children}
      </motion.div>
    </section>
  );
}
