-- CreateTable
CREATE TABLE "BrandMonthStat" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "followersStart" INTEGER,
    "followersEnd" INTEGER,
    "dmsTotal" INTEGER,
    "summary" TEXT NOT NULL DEFAULT '',
    "recsJson" TEXT NOT NULL DEFAULT '[]',
    "summaryBy" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BrandMonthStat_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ContentMetric" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "itemId" INTEGER NOT NULL,
    "reach" INTEGER NOT NULL DEFAULT 0,
    "likes" INTEGER NOT NULL DEFAULT 0,
    "comments" INTEGER NOT NULL DEFAULT 0,
    "saves" INTEGER NOT NULL DEFAULT 0,
    "shares" INTEGER NOT NULL DEFAULT 0,
    "views" INTEGER NOT NULL DEFAULT 0,
    "profileVisits" INTEGER NOT NULL DEFAULT 0,
    "follows" INTEGER NOT NULL DEFAULT 0,
    "dms" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ContentMetric_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ContentItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ContentMetric" ("comments", "id", "itemId", "likes", "reach", "saves", "shares", "updatedAt", "views") SELECT "comments", "id", "itemId", "likes", "reach", "saves", "shares", "updatedAt", "views" FROM "ContentMetric";
DROP TABLE "ContentMetric";
ALTER TABLE "new_ContentMetric" RENAME TO "ContentMetric";
CREATE UNIQUE INDEX "ContentMetric_itemId_key" ON "ContentMetric"("itemId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "BrandMonthStat_brandId_month_key" ON "BrandMonthStat"("brandId", "month");
