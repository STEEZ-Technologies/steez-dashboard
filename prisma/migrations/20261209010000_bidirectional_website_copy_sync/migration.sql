ALTER TABLE "Tenant"
ADD COLUMN "websiteCopySyncedAt" TIMESTAMP(3),
ADD COLUMN "websiteCopyDeployedAt" TIMESTAMP(3),
ADD COLUMN "websiteCopyConflictCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "websiteCopyUnmappedCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "websiteCopyBaseline" JSONB;
