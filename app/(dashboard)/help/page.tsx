import { getDictionary, getLocale } from "@/lib/i18n";
import { MANUAL } from "@/lib/help/manual";
import { PageHeader } from "@/components/shell/page-header";
import { HelpSectionView } from "@/components/help/help-section";
import { ScrollToHash } from "@/components/help/scroll-to-hash";
import {
  Building2,
  ChartNoAxesCombined,
  ChevronDown,
  CircleHelp,
  Compass,
  FileText,
  FolderOpen,
  Gauge,
  History,
  Inbox,
  Languages,
  Newspaper,
  Package,
  PanelsTopLeft,
  Send,
  Settings,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";

const TOPIC_ICONS: Record<string, LucideIcon> = {
  basics: Compass,
  publishing: Send,
  languages: Languages,
  overview: Gauge,
  analytics: ChartNoAxesCombined,
  enquiries: Inbox,
  products: Package,
  categories: Tags,
  news: Newspaper,
  resources: FolderOpen,
  documents: FileText,
  homepage: PanelsTopLeft,
  company: Building2,
  history: History,
  team: Users,
  settings: Settings,
  faq: CircleHelp,
};

/* The dashboard manual (lib/help/manual.ts), end to end. Each topic has an
   anchor, so the (i) panels link straight to theirs. */
export default async function HelpPage() {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const t = dict.manual;

  return (
    <div>
      <ScrollToHash />
      <PageHeader title={t.title} description={t.subtitle} />

      <div className="grid max-w-3xl gap-8">
        {MANUAL.map((chapter) => (
          <section key={chapter.title.en} className="grid gap-3">
            <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {chapter.title[locale]}
            </h2>
            <div className="grid gap-2">
              {chapter.topics.map((topic) => {
                const Icon = TOPIC_ICONS[topic.id] ?? CircleHelp;
                return (
                  <details
                    key={topic.id}
                    id={topic.id}
                    className="group scroll-mt-20 rounded-xl border bg-card open:shadow-sm"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-4 py-3.5 font-medium transition-colors hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                          <Icon className="size-[18px]" strokeWidth={1.8} aria-hidden />
                        </span>
                        <span>{topic.title[locale]}</span>
                      </span>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
                    </summary>
                    <div className="grid gap-6 border-t px-4 py-5 sm:px-5">
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {topic.summary[locale]}
                      </p>
                      <div className="grid gap-6">
                        {topic.sections.map((s, i) => (
                          <HelpSectionView key={i} section={s} locale={locale} labels={t} />
                        ))}
                      </div>
                    </div>
                  </details>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
