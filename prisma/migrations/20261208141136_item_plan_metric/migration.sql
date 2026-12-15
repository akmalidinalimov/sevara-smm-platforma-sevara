-- AlterTable
ALTER TABLE "ContentItem" ADD COLUMN "assignee" TEXT;
ALTER TABLE "ContentItem" ADD COLUMN "dueDate" TEXT;
ALTER TABLE "ContentItem" ADD COLUMN "plannedDate" TEXT;
ALTER TABLE "ContentItem" ADD COLUMN "plannedTime" TEXT;
ALTER TABLE "ContentItem" ADD COLUMN "plannedTimeReason" TEXT;
ALTER TABLE "ContentItem" ADD COLUMN "publishedAt" DATETIME;
ALTER TABLE "ContentItem" ADD COLUMN "publishedUrl" TEXT;

-- CreateTable
CREATE TABLE "ContentMetric" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "itemId" INTEGER NOT NULL,
    "reach" INTEGER NOT NULL DEFAULT 0,
    "likes" INTEGER NOT NULL DEFAULT 0,
    "comments" INTEGER NOT NULL DEFAULT 0,
    "saves" INTEGER NOT NULL DEFAULT 0,
    "shares" INTEGER NOT NULL DEFAULT 0,
    "views" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ContentMetric_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ContentItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Brand" ("audienceJson", "brandMd", "contentLang", "createdAt", "id", "instructionMd", "kitJson", "knowledgeMd", "name", "productSites", "slug", "status", "type", "updatedAt") SELECT "audienceJson", "brandMd", "contentLang", "createdAt", "id", "instructionMd", "kitJson", "knowledgeMd", "name", "productSites", "slug", "status", "type", "updatedAt" FROM "Brand";
DROP TABLE "Brand";
ALTER TABLE "new_Brand" RENAME TO "Brand";
CREATE UNIQUE INDEX "Brand_slug_key" ON "Brand"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "ContentMetric_itemId_key" ON "ContentMetric"("itemId");
