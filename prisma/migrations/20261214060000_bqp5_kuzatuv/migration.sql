-- CreateTable
CREATE TABLE "KzAccount" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "handle" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "followers" INTEGER,
    "postsTotal" INTEGER,
    "avgViews" INTEGER,
    "lang" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT 'qo''lda',
    "postsJson" TEXT NOT NULL DEFAULT '[]',
    "analysisJson" TEXT NOT NULL DEFAULT '',
    "scannedAt" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "KzReport" (
    "brandId" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "json" TEXT NOT NULL DEFAULT '',
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "KzAccount_brandId_handle_key" ON "KzAccount"("brandId", "handle");

