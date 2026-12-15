-- CreateTable
CREATE TABLE "PartnerLead" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'direct',
    "itemId" INTEGER,
    "stage" TEXT NOT NULL DEFAULT 'interested',
    "objection" TEXT,
    "nextStep" TEXT NOT NULL DEFAULT '',
    "nextDate" TEXT,
    "note" TEXT NOT NULL DEFAULT '',
    "stageAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PartnerLead_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PartnerKit" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "resultJson" TEXT NOT NULL DEFAULT '{}',
    "runId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PartnerKit_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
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
    "partnersEnabled" BOOLEAN NOT NULL DEFAULT false,
    "kitStatus" TEXT NOT NULL DEFAULT 'final',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Brand" ("adsEnabled", "audienceJson", "brandMd", "clientApproval", "contentLang", "contractCurrency", "contractFee", "createdAt", "description", "id", "igHandle", "instructionMd", "kbUpdatedAt", "kitJson", "kitStatus", "knowledgeMd", "logoPath", "name", "paymentDay", "pkgPosts", "pkgReels", "pkgStories", "productSites", "reelsProd", "rubricsJson", "slug", "status", "team", "type", "updatedAt") SELECT "adsEnabled", "audienceJson", "brandMd", "clientApproval", "contentLang", "contractCurrency", "contractFee", "createdAt", "description", "id", "igHandle", "instructionMd", "kbUpdatedAt", "kitJson", "kitStatus", "knowledgeMd", "logoPath", "name", "paymentDay", "pkgPosts", "pkgReels", "pkgStories", "productSites", "reelsProd", "rubricsJson", "slug", "status", "team", "type", "updatedAt" FROM "Brand";
DROP TABLE "Brand";
ALTER TABLE "new_Brand" RENAME TO "Brand";
CREATE UNIQUE INDEX "Brand_slug_key" ON "Brand"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "PartnerLead_brandId_stage_idx" ON "PartnerLead"("brandId", "stage");
