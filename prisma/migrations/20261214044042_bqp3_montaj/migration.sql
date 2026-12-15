-- CreateTable
CREATE TABLE "MjAsset" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "thumb" TEXT,
    "durS" REAL,
    "width" INTEGER,
    "height" INTEGER,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "MjJob" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "tool" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "stage" TEXT NOT NULL DEFAULT '',
    "paramsJson" TEXT NOT NULL DEFAULT '{}',
    "assetsJson" TEXT NOT NULL DEFAULT '[]',
    "itemId" INTEGER,
    "resultJson" TEXT NOT NULL DEFAULT '{}',
    "error" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "MjTemplate" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'own',
    "sampleId" INTEGER,
    "specJson" TEXT NOT NULL DEFAULT '{}',
    "skill" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "MjSample" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "sourceUrl" TEXT,
    "filesJson" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'queued',
    "dossierJson" TEXT NOT NULL DEFAULT '{}',
    "analysisJson" TEXT NOT NULL DEFAULT '{}',
    "answersJson" TEXT NOT NULL DEFAULT '{}',
    "templateId" INTEGER,
    "error" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "MjAsset_brandId_idx" ON "MjAsset"("brandId");

-- CreateIndex
CREATE INDEX "MjJob_brandId_idx" ON "MjJob"("brandId");

-- CreateIndex
CREATE INDEX "MjJob_itemId_idx" ON "MjJob"("itemId");

-- CreateIndex
CREATE INDEX "MjTemplate_brandId_kind_idx" ON "MjTemplate"("brandId", "kind");

-- CreateIndex
CREATE INDEX "MjSample_brandId_idx" ON "MjSample"("brandId");
