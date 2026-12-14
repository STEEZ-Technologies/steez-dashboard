CREATE TABLE "GoogleAnalyticsConnection" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "googleEmail" TEXT NOT NULL,
  "refreshTokenEncrypted" TEXT NOT NULL,
  "accessTokenEncrypted" TEXT,
  "accessTokenExpiresAt" TIMESTAMP(3),
  "ga4PropertyId" TEXT,
  "searchConsoleSiteUrl" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GoogleAnalyticsConnection_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GoogleAnalyticsConnection_tenantId_key" ON "GoogleAnalyticsConnection"("tenantId");
ALTER TABLE "GoogleAnalyticsConnection" ADD CONSTRAINT "GoogleAnalyticsConnection_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
