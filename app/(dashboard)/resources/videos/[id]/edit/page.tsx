import { notFound } from "next/navigation";
import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { youTubeUrl } from "@/lib/youtube";
import { CorbelLand } from "@/components/corbel-dashboard";
import { VideoForm } from "@/components/resources/VideoForm";
import { PageHeader } from "@/components/shell/page-header";
import { LanguageScope, LanguageTabs } from "@/components/shared/language-tabs";
import { getDictionary, getLocale } from "@/lib/i18n";
import { sanitizeContentReturn } from "@/lib/content-return-url";
import { updateVideo } from "../../actions";

export default async function EditVideoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const [{ id }, { returnTo: rawReturnTo }] = await Promise.all([params, searchParams]);
  const returnTo = sanitizeContentReturn(rawReturnTo);
  const { tenantId } = await getTenantFromSession();
  const video = await prisma.video.findFirst({ where: { id, tenantId } });
  if (!video) notFound();
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const t = dict.videos;

  return (
    <div className="corbel-stagger">
      <PageHeader
        title={t.editTitle}
        description={locale === "zh" && video.titleZh ? video.titleZh : video.titleEn}
        backHref={returnTo ?? "/resources"}
        backLabel={returnTo?.startsWith("/content") ? dict.nav.content : dict.nav.resources}
      />
      <CorbelLand i={0} as="div">
        <LanguageScope>
          <LanguageTabs />
          <VideoForm
            action={updateVideo.bind(null, video.id)}
            submitLabel={dict.actions.saveChanges}
            returnTo={returnTo}
            defaultValues={{
              video: youTubeUrl(video.youtubeId, video.short),
              short: video.short,
              kind: video.kind,
              titleEn: video.titleEn,
              titleZh: video.titleZh ?? "",
              published: video.published,
            }}
          />
        </LanguageScope>
      </CorbelLand>
    </div>
  );
}
