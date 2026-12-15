import { FileText, Plus } from "lucide-react";
import { getTenantFromSession } from "@/lib/tenant";
import { prisma } from "@/lib/db";
import { getPublishState } from "@/lib/publish";
import { CorbelLand } from "@/components/corbel-dashboard";
import { PublishBanner } from "@/components/shell/publish-banner";
import { PageHeader } from "@/components/shell/page-header";
import { LinkButton } from "@/components/ui/link-button";
import { getDictionary } from "@/lib/i18n";
import { ResourcesTable, type GuideRow } from "@/components/resources/resources-table";
import { VideosTable, type VideoRow } from "@/components/resources/videos-table";
import { youTubeUrl } from "@/lib/youtube";

export default async function ResourcesPage() {
  const { tenantId, role } = await getTenantFromSession();
  const dict = await getDictionary();
  const publishState = await getPublishState(tenantId);
  const [guides, videos, docGroups, docs] = await Promise.all([
    prisma.guide.findMany({
      where: { tenantId },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.video.findMany({
      where: { tenantId },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.documentGroup.count({ where: { tenantId } }),
    prisma.document.count({ where: { tenantId } }),
  ]);

  const rows: GuideRow[] = guides.map((g) => ({
    id: g.id,
    titleEn: g.titleEn,
    reader: g.reader,
    published: g.published,
  }));

  const videoRows: VideoRow[] = videos.map((v) => ({
    id: v.id,
    titleEn: v.titleEn,
    titleZh: v.titleZh,
    kind: v.kind,
    short: v.short,
    url: youTubeUrl(v.youtubeId, v.short),
    published: v.published,
  }));

  return (
    <div className="corbel-stagger space-y-6">
      <PublishBanner
        pendingCount={publishState.pendingCount}
        configured={publishState.configured}
        canPublish={role === "OWNER"}
      />
      <PageHeader
        eyebrow={dict.pages.resources.eyebrow}
        title={dict.pages.resources.title}
        description={dict.resources.subtitle}
        action={
          <LinkButton size="lg" className="h-11 rounded-full px-5 text-sm font-semibold shadow-md" href="/resources/new">
            <Plus className="size-4" /> {dict.actions.newGuide}
          </LinkButton>
        }
      />
      <CorbelLand i={0} as="section" className="cb-pane overflow-hidden p-4 sm:p-5">
        <ResourcesTable guides={rows} />
      </CorbelLand>

      <CorbelLand i={1} as="section" className="cb-pane overflow-hidden p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{dict.videos.title}</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {dict.videos.subtitle}
            </p>
          </div>
          <LinkButton href="/resources/videos/new" variant="outline" className="self-start sm:self-auto">
            <Plus /> {dict.actions.newVideo}
          </LinkButton>
        </div>
        <VideosTable videos={videoRows} />
      </CorbelLand>

      <CorbelLand i={2} as="section" className="cb-pane p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{dict.documents.title}</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {dict.documents.summary.replace("{groups}", String(docGroups)).replace("{docs}", String(docs))}
            </p>
          </div>
          <LinkButton href="/resources/documents" variant="outline" className="self-start sm:self-auto">
            <FileText /> {dict.documents.manage}
          </LinkButton>
        </div>
      </CorbelLand>
    </div>
  );
}
