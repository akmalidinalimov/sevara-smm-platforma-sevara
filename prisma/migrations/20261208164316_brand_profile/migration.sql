-- CreateTable
CREATE TABLE "SourceFile" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "filename" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "path" TEXT NOT NULL,
    "extractedText" TEXT,
    "uploadedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SourceFile_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "KnowledgeHistory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "brandId" INTEGER NOT NULL,
    "contentMd" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'manual',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "KnowledgeHistory_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand" ("id") ON DELETE CASCADE ON UPDATE CASCADE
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
INSERT INTO "new_Brand" ("audienceJson", "brandMd", "clientApproval", "contentLang", "createdAt", "id", "instructionMd", "kitJson", "knowledgeMd", "name", "productSites", "slug", "status", "type", "updatedAt") SELECT "audienceJson", "brandMd", "clientApproval", "contentLang", "createdAt", "id", "instructionMd", "kitJson", "knowledgeMd", "name", "productSites", "slug", "status", "type", "updatedAt" FROM "Brand";
DROP TABLE "Brand";
ALTER TABLE "new_Brand" RENAME TO "Brand";
CREATE UNIQUE INDEX "Brand_slug_key" ON "Brand"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "KnowledgeHistory_brandId_idx" ON "KnowledgeHistory"("brandId");
