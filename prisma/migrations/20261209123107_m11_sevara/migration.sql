-- CreateTable
CREATE TABLE "ProfileAudit" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "mode" TEXT NOT NULL,
    "resultJson" TEXT NOT NULL DEFAULT '{}',
    "runId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProfileAudit_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AdPlan" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "goal" TEXT NOT NULL,
    "productIds" TEXT NOT NULL DEFAULT '[]',
    "budget" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'UZS',
    "note" TEXT NOT NULL DEFAULT '',
    "resultJson" TEXT NOT NULL DEFAULT '{}',
    "runId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AdPlan_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BrandGoal" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "target" INTEGER NOT NULL,
    "manual" INTEGER NOT NULL DEFAULT 0,
    "isMain" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT NOT NULL DEFAULT '',
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BrandGoal_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Brand" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'client',
    "contentLang" TEXT NOT NULL DEFAULT 'uz',
    "status" TEXT NOT NULL DEFAULT 'active',
    "brandMd" TEXT NOT NULL DEFAULT '',
    "instructionMd" TEXT NOT NULL DEFAULT '',
    "knowledgeMd" TEXT NOT NULL DEFAULT '',
    "audienceJson" TEXT NOT NULL DEFAULT '{}',
    "kitJson" TEXT NOT NULL DEFAULT '{}',
    "productSites" TEXT NOT NULL DEFAULT '[]',
    "clientApproval" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT NOT NULL DEFAULT '',
    "contractFee" INTEGER NOT NULL DEFAULT 0,
    "contractCurrency" TEXT NOT NULL DEFAULT 'UZS',
    "paymentDay" INTEGER NOT NULL DEFAULT 5,
    "team" TEXT NOT NULL DEFAULT '[]',
    "reelsProd" TEXT NOT NULL DEFAULT 'motion',
    "pkgPosts" INTEGER NOT NULL DEFAULT 8,
    "pkgReels" INTEGER NOT NULL DEFAULT 4,
    "pkgStories" INTEGER NOT NULL DEFAULT 12,
    "logoPath" TEXT,
    "kbUpdatedAt" DATETIME,
    "rubricsJson" TEXT NOT NULL DEFAULT '[]',
    "igHandle" TEXT,
    "adsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "kitStatus" TEXT NOT NULL DEFAULT 'final',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Brand" ("audienceJson", "brandMd", "clientApproval", "contentLang", "contractCurrency", "contractFee", "createdAt", "description", "id", "instructionMd", "kbUpdatedAt", "kitJson", "knowledgeMd", "logoPath", "name", "paymentDay", "pkgPosts", "pkgReels", "pkgStories", "productSites", "reelsProd", "slug", "status", "team", "type", "updatedAt") SELECT "audienceJson", "brandMd", "clientApproval", "contentLang", "contractCurrency", "contractFee", "createdAt", "description", "id", "instructionMd", "kbUpdatedAt", "kitJson", "knowledgeMd", "logoPath", "name", "paymentDay", "pkgPosts", "pkgReels", "pkgStories", "productSites", "reelsProd", "slug", "status", "team", "type", "updatedAt" FROM "Brand";
DROP TABLE "Brand";
ALTER TABLE "new_Brand" RENAME TO "Brand";
CREATE UNIQUE INDEX "Brand_slug_key" ON "Brand"("slug");
CREATE TABLE "new_ContentItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "format" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "ideaText" TEXT NOT NULL DEFAULT '',
    "hook" TEXT NOT NULL DEFAULT '',
    "productId" INTEGER,
    "source" TEXT NOT NULL DEFAULT 'agency',
    "planItem" BOOLEAN NOT NULL DEFAULT false,
    "planMonth" TEXT,
    "pillar" TEXT NOT NULL DEFAULT '',
    "purpose" TEXT,
    "status" TEXT NOT NULL DEFAULT 'idea',
    "chainState" TEXT NOT NULL DEFAULT 'none',
    "slides" INTEGER,
    "production" TEXT,
    "durationS" INTEGER,
    "styleRefId" INTEGER,
    "rawVideo" TEXT,
    "musicPath" TEXT,
    "rubric" TEXT,
    "placement" TEXT NOT NULL DEFAULT 'organic',
    "plannedDate" TEXT,
    "plannedTime" TEXT,
    "plannedTimeReason" TEXT,
    "assignee" TEXT,
    "dueDate" TEXT,
    "publishedUrl" TEXT,
    "publishedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ContentItem_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ContentItem_styleRefId_fkey" FOREIGN KEY ("styleRefId") REFERENCES "StyleRef" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ContentItem" ("assignee", "brandId", "chainState", "createdAt", "dueDate", "durationS", "format", "hook", "id", "ideaText", "musicPath", "pillar", "planItem", "planMonth", "plannedDate", "plannedTime", "plannedTimeReason", "productId", "production", "publishedAt", "publishedUrl", "purpose", "rawVideo", "slides", "source", "status", "styleRefId", "title", "updatedAt") SELECT "assignee", "brandId", "chainState", "createdAt", "dueDate", "durationS", "format", "hook", "id", "ideaText", "musicPath", "pillar", "planItem", "planMonth", "plannedDate", "plannedTime", "plannedTimeReason", "productId", "production", "publishedAt", "publishedUrl", "purpose", "rawVideo", "slides", "source", "status", "styleRefId", "title", "updatedAt" FROM "ContentItem";
DROP TABLE "ContentItem";
ALTER TABLE "new_ContentItem" RENAME TO "ContentItem";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "ProfileAudit_brandId_idx" ON "ProfileAudit"("brandId");

-- CreateIndex
CREATE INDEX "AdPlan_brandId_month_idx" ON "AdPlan"("brandId", "month");

-- CreateIndex
CREATE UNIQUE INDEX "BrandGoal_brandId_month_metric_label_key" ON "BrandGoal"("brandId", "month", "metric", "label");
