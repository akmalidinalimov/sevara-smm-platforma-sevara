-- AlterTable
ALTER TABLE "AgentRun" ADD COLUMN "modelWeight" REAL;

-- CreateTable
CREATE TABLE "IncomeEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'UZS',
    "status" TEXT NOT NULL DEFAULT 'unpaid',
    "dueDate" TEXT,
    "paidDate" TEXT,
    "auto" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "IncomeEntry_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ExpenseEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'UZS',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExpenseEntry_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StaffEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "personName" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT '',
    "hours" REAL NOT NULL,
    "rate" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'UZS',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StaffEntry_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ExchangeRate" (
    "month" TEXT NOT NULL PRIMARY KEY,
    "rate" INTEGER NOT NULL,
    "updatedAt" DATETIME NOT NULL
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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Brand" ("audienceJson", "brandMd", "clientApproval", "contentLang", "contractFee", "createdAt", "description", "id", "instructionMd", "kbUpdatedAt", "kitJson", "knowledgeMd", "logoPath", "name", "paymentDay", "pkgPosts", "pkgReels", "pkgStories", "productSites", "reelsProd", "slug", "status", "team", "type", "updatedAt") SELECT "audienceJson", "brandMd", "clientApproval", "contentLang", "contractFee", "createdAt", "description", "id", "instructionMd", "kbUpdatedAt", "kitJson", "knowledgeMd", "logoPath", "name", "paymentDay", "pkgPosts", "pkgReels", "pkgStories", "productSites", "reelsProd", "slug", "status", "team", "type", "updatedAt" FROM "Brand";
DROP TABLE "Brand";
ALTER TABLE "new_Brand" RENAME TO "Brand";
CREATE UNIQUE INDEX "Brand_slug_key" ON "Brand"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "IncomeEntry_brandId_month_idx" ON "IncomeEntry"("brandId", "month");

-- CreateIndex
CREATE INDEX "IncomeEntry_status_dueDate_idx" ON "IncomeEntry"("status", "dueDate");

-- CreateIndex
CREATE INDEX "ExpenseEntry_brandId_month_idx" ON "ExpenseEntry"("brandId", "month");

-- CreateIndex
CREATE INDEX "StaffEntry_brandId_month_idx" ON "StaffEntry"("brandId", "month");
