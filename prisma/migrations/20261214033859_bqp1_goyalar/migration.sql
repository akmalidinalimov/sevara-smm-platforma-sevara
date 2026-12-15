-- v2.7-port P1 (G'oyalar va Reja): faqat yangi jadval va yangi ixtiyoriy (default'li) ustunlar; mavjud ma'lumotga tegilmaydi

-- CreateTable
CREATE TABLE "CfBrandProfile" (
    "brandId" INTEGER NOT NULL PRIMARY KEY,
    "answersJson" TEXT NOT NULL DEFAULT '{}',
    "sourcesJson" TEXT NOT NULL DEFAULT '{}',
    "dnkDraft" TEXT NOT NULL DEFAULT '',
    "dnkPrev" TEXT NOT NULL DEFAULT '',
    "dnkAt" DATETIME,
    "updatedAt" DATETIME NOT NULL
);

-- AlterTable
ALTER TABLE "CfIdea" ADD COLUMN "season" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CfIdea" ADD COLUMN "rejectReason" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CfIdea" ADD COLUMN "lengthManual" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CfIdea" ADD COLUMN "scriptsJson" TEXT NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "CfWeek" ADD COLUMN "spareIds" TEXT NOT NULL DEFAULT '[]';
