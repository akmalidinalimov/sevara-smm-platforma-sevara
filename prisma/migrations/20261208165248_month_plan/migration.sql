-- CreateTable
CREATE TABLE "MonthPlan" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "dataJson" TEXT NOT NULL DEFAULT '{}',
    "runId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MonthPlan_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "plannedDate" TEXT,
    "plannedTime" TEXT,
    "plannedTimeReason" TEXT,
    "assignee" TEXT,
    "dueDate" TEXT,
    "publishedUrl" TEXT,
    "publishedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ContentItem_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ContentItem" ("assignee", "brandId", "chainState", "createdAt", "dueDate", "durationS", "format", "hook", "id", "ideaText", "plannedDate", "plannedTime", "plannedTimeReason", "productId", "production", "publishedAt", "publishedUrl", "slides", "status", "title", "updatedAt") SELECT "assignee", "brandId", "chainState", "createdAt", "dueDate", "durationS", "format", "hook", "id", "ideaText", "plannedDate", "plannedTime", "plannedTimeReason", "productId", "production", "publishedAt", "publishedUrl", "slides", "status", "title", "updatedAt" FROM "ContentItem";
DROP TABLE "ContentItem";
ALTER TABLE "new_ContentItem" RENAME TO "ContentItem";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "MonthPlan_brandId_month_key" ON "MonthPlan"("brandId", "month");
