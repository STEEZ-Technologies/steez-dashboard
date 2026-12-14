import { createHash } from "node:crypto";
import copyBaseline from "@/lib/kawada-copy-baseline.json";
import assetManifest from "@/lib/kawada-preview-media.json";
import { prisma } from "@/lib/db";
import { getLocale } from "@/lib/i18n";
import { websitePage } from "./content";
import { LiveSplitEditor, type KawadaHistoryEntry } from "./live-split-editor";
import { WebsiteSyncPanel } from "../sync-panel";
import { CorbelLand } from "@/components/corbel-dashboard";

export default async function WebsiteEditor({
  params,
  searchParams,
}: {
  params: Promise<{ page: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const [{ page }, query, locale] = await Promise.all([
    params,
    searchParams,
    getLocale(),
  ]);
  const zh = locale === "zh";
  const language = query.lang ?? locale;
  const { where, actor } = await websitePage(page, language);

  const [rows, media, revisions, syncTenant, dashboardEdit] = await Promise.all([
    prisma.websiteCopy.findMany({ where, orderBy: { position: "asc" } }),
    prisma.websiteMedia.findMany({
      where,
      select: {
        id: true,
        section: true,
        kind: true,
        label: true,
        url: true,
        version: true,
      },
      orderBy: [{ section: "asc" }, { label: "asc" }, { id: "asc" }],
    }),
    prisma.websiteCopyRevision.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { version: "desc" }, { position: "asc" }],
      take: 50,
      select: {
        id: true,
        position: true,
        version: true,
        before: true,
        after: true,
        action: true,
        userEmail: true,
        createdAt: true,
      },
    }),
    prisma.tenant.findUniqueOrThrow({
      where: { id: where.tenantId },
      select: {
        deployHookUrl: true,
        websiteCopySyncedAt: true,
        websiteCopyDeployedAt: true,
        websiteCopyConflictCount: true,
        websiteCopyUnmappedCount: true,
      },
    }),
    prisma.websiteCopyRevision.aggregate({
      where: { tenantId: where.tenantId, action: { not: "siteSync" } },
      _max: { createdAt: true },
    }),
  ]);

  const pagePath = `/${language}/${page === "home" ? "" : page + "/"}`;
  const proxyPath = `/${language}${page === "home" ? "" : "/" + page}`;
  const url = `https://kawada.steez.digital${pagePath}`;
  const slots =
    assetManifest[`${page}/${language}` as keyof typeof assetManifest] ?? [];
  const assetIds = slots.map(([section, source]) =>
    createHash("md5")
      .update([where.tenantId, page, language, section, source].join("/"))
      .digest("hex"),
  );
  const mediaSlots = slots.map(([, source], i) => ({
    id: assetIds[i],
    originalUrl: String(source),
  }));
  const baseline = (copyBaseline[
    `${page}/${language}` as keyof typeof copyBaseline
  ] ?? {}) as Record<string, string>;
  const savedRows = rows.map(({ position, text, version }) => ({
    position,
    text,
    version,
  }));
  const history: KawadaHistoryEntry[] = revisions.map((r) => ({
    id: r.id,
    position: r.position,
    version: r.version,
    action: r.action,
    before: r.before,
    after: r.after,
    userEmail: r.userEmail,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <div className="min-w-0 space-y-5">
      <CorbelLand i={0} as="div">
        <WebsiteSyncPanel
          zh={zh}
          canSync={actor.role === "OWNER"}
          configured={Boolean(syncTenant.deployHookUrl)}
          deployedAt={syncTenant.websiteCopyDeployedAt?.toISOString() ?? null}
          syncedAt={syncTenant.websiteCopySyncedAt?.toISOString() ?? null}
          dashboardEditedAt={dashboardEdit._max.createdAt?.toISOString() ?? null}
          conflictCount={syncTenant.websiteCopyConflictCount}
          unmappedCount={syncTenant.websiteCopyUnmappedCount}
        />
      </CorbelLand>

      <CorbelLand i={1} as="div">
        <LiveSplitEditor
          key={page + language}
          page={page}
          language={language}
          liveUrl={url}
          proxyUrl={proxyPath}
          baseline={baseline}
          mediaSlots={mediaSlots}
          rows={savedRows}
          media={media}
          history={history}
          zh={zh}
        />
      </CorbelLand>
    </div>
  );
}
