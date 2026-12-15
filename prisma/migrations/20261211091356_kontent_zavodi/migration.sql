-- CreateTable
CREATE TABLE "CfSetting" (
    "brandId" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "autopilot" BOOLEAN NOT NULL DEFAULT true,
    "bankTarget" INTEGER NOT NULL DEFAULT 50,
    "lastJson" TEXT NOT NULL DEFAULT '{}',
    "learnJson" TEXT NOT NULL DEFAULT '{}',
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "CfSeries" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "rubric" TEXT,
    "format" TEXT NOT NULL DEFAULT 'any',
    "desc" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "CfIdea" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "seriesId" INTEGER,
    "topic" TEXT NOT NULL,
    "rubric" TEXT,
    "format" TEXT NOT NULL DEFAULT 'reels',
    "length" TEXT,
    "funnel" TEXT NOT NULL DEFAULT 'attention',
    "ctaType" TEXT NOT NULL DEFAULT 'save',
    "about" TEXT NOT NULL DEFAULT '',
    "why" TEXT NOT NULL DEFAULT '',
    "signal" TEXT NOT NULL DEFAULT '',
    "planJson" TEXT NOT NULL DEFAULT '[]',
    "hooksJson" TEXT NOT NULL DEFAULT '[]',
    "hookKey" TEXT,
    "hookText" TEXT NOT NULL DEFAULT '',
    "star" BOOLEAN NOT NULL DEFAULT false,
    "taste" TEXT,
    "status" TEXT NOT NULL DEFAULT 'bank',
    "source" TEXT NOT NULL DEFAULT 'agent',
    "itemId" INTEGER,
    "weekId" INTEGER,
    "fixes" INTEGER NOT NULL DEFAULT 0,
    "criticJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "CfInsight" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "json" TEXT NOT NULL,
    "runId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "CfRule" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "agent" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT '',
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "CfWeek" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "weekStart" TEXT NOT NULL,
    "ideaIds" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" DATETIME
);

-- CreateTable
CREATE TABLE "CfMessage" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "role" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "actionsJson" TEXT NOT NULL DEFAULT '[]',
    "voice" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "CfSeries_brandId_idx" ON "CfSeries"("brandId");

-- CreateIndex
CREATE INDEX "CfIdea_brandId_status_idx" ON "CfIdea"("brandId", "status");

-- CreateIndex
CREATE INDEX "CfIdea_itemId_idx" ON "CfIdea"("itemId");

-- CreateIndex
CREATE INDEX "CfInsight_brandId_idx" ON "CfInsight"("brandId");

-- CreateIndex
CREATE INDEX "CfWeek_brandId_idx" ON "CfWeek"("brandId");

-- CreateIndex
CREATE INDEX "CfMessage_brandId_idx" ON "CfMessage"("brandId");
