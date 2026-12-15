-- v2.7-port P4: Studiya vidjetlari joylashuvi va sarlavha shrifti (yangi jadval, mavjud ma'lumotga tegmaydi)
CREATE TABLE "StudioUi" (
    "userId" INTEGER NOT NULL PRIMARY KEY,
    "layoutJson" TEXT NOT NULL DEFAULT '{}',
    "headFont" TEXT NOT NULL DEFAULT 'manrope',
    "updatedAt" DATETIME NOT NULL
);
