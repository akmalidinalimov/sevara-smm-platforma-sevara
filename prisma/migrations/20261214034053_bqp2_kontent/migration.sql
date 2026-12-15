-- CreateTable
CREATE TABLE "KfItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "itemId" INTEGER NOT NULL,
    "captionsJson" TEXT NOT NULL DEFAULT '[]',
    "captionPickJson" TEXT NOT NULL DEFAULT '',
    "gateJson" TEXT NOT NULL DEFAULT '',
    "qualityJson" TEXT NOT NULL DEFAULT '',
    "vqaJson" TEXT NOT NULL DEFAULT '',
    "coverJson" TEXT NOT NULL DEFAULT '',
    "avgWatch" REAL,
    "dropS" REAL,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "cardAt" DATETIME,
    "trashedAt" DATETIME,
    "trashJson" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "KfNote" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "itemId" INTEGER NOT NULL,
    "t" REAL NOT NULL,
    "text" TEXT NOT NULL,
    "by" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'open',
    "auto" BOOLEAN NOT NULL DEFAULT false,
    "videoVersionId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "KfIdea" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "ideaId" INTEGER NOT NULL,
    "hookScoresJson" TEXT NOT NULL DEFAULT '',
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "KfTrack" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "mood" TEXT NOT NULL DEFAULT '',
    "fav" BOOLEAN NOT NULL DEFAULT false,
    "durS" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "KfBrand" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "favStyles" TEXT NOT NULL DEFAULT '[]',
    "tplJson" TEXT NOT NULL DEFAULT '{}',
    "gateOn" BOOLEAN NOT NULL DEFAULT true,
    "nightOn" BOOLEAN NOT NULL DEFAULT false,
    "bestOn" BOOLEAN NOT NULL DEFAULT false,
    "autoRetry" BOOLEAN NOT NULL DEFAULT false,
    "bestTimesJson" TEXT NOT NULL DEFAULT '',
    "stateJson" TEXT NOT NULL DEFAULT '{}',
    "bestJson" TEXT NOT NULL DEFAULT '[]',
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "KfItem_itemId_key" ON "KfItem"("itemId");

-- CreateIndex
CREATE INDEX "KfNote_itemId_idx" ON "KfNote"("itemId");

-- CreateIndex
CREATE UNIQUE INDEX "KfIdea_ideaId_key" ON "KfIdea"("ideaId");

-- CreateIndex
CREATE INDEX "KfTrack_brandId_idx" ON "KfTrack"("brandId");

-- CreateIndex
CREATE UNIQUE INDEX "KfBrand_brandId_key" ON "KfBrand"("brandId");
