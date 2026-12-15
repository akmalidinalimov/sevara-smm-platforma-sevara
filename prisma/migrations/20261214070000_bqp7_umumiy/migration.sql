-- CreateTable
CREATE TABLE "UsStyle" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER,
    "jobId" INTEGER,
    "name" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'inspired',
    "source" TEXT NOT NULL DEFAULT '',
    "summary" TEXT NOT NULL DEFAULT '',
    "cardJson" TEXT NOT NULL DEFAULT '{}',
    "sheet" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "UsKit" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "handle" TEXT NOT NULL DEFAULT '',
    "bg" TEXT NOT NULL DEFAULT '#FFFFFF',
    "text" TEXT NOT NULL DEFAULT '#1B1B1B',
    "accent" TEXT NOT NULL DEFAULT '#1DBD10',
    "accent2" TEXT NOT NULL DEFAULT '#0E8A0A',
    "muted" TEXT NOT NULL DEFAULT '#8A8A8A',
    "fontHead" TEXT NOT NULL DEFAULT 'Montserrat',
    "fontBody" TEXT NOT NULL DEFAULT 'Inter',
    "logoAssetId" INTEGER,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "UsTemplate" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "paramsJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "UsKit_brandId_key" ON "UsKit"("brandId");

