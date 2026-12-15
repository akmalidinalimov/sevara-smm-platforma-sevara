-- CreateTable
CREATE TABLE "StyleRef" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "section" TEXT NOT NULL DEFAULT 'style',
    "sourceUrl" TEXT,
    "videoPath" TEXT,
    "status" TEXT NOT NULL DEFAULT 'processing',
    "error" TEXT,
    "statsJson" TEXT NOT NULL DEFAULT '{}',
    "framesJson" TEXT NOT NULL DEFAULT '[]',
    "transcript" TEXT NOT NULL DEFAULT '',
    "cardJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StyleRef_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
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
    "styleRefId" INTEGER,
    "rawVideo" TEXT,
    "musicPath" TEXT,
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
INSERT INTO "new_ContentItem" ("assignee", "brandId", "chainState", "createdAt", "dueDate", "durationS", "format", "hook", "id", "ideaText", "pillar", "planItem", "planMonth", "plannedDate", "plannedTime", "plannedTimeReason", "productId", "production", "publishedAt", "publishedUrl", "purpose", "slides", "source", "status", "title", "updatedAt") SELECT "assignee", "brandId", "chainState", "createdAt", "dueDate", "durationS", "format", "hook", "id", "ideaText", "pillar", "planItem", "planMonth", "plannedDate", "plannedTime", "plannedTimeReason", "productId", "production", "publishedAt", "publishedUrl", "purpose", "slides", "source", "status", "title", "updatedAt" FROM "ContentItem";
DROP TABLE "ContentItem";
ALTER TABLE "new_ContentItem" RENAME TO "ContentItem";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
