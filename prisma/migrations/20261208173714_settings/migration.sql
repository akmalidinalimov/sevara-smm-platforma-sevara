-- CreateTable
CREATE TABLE "UserPrefs" (
    "userId" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "theme" TEXT NOT NULL DEFAULT 'greenleaf',
    "mode" TEXT NOT NULL DEFAULT 'light',
    "font" TEXT NOT NULL DEFAULT 'worksans',
    "size" TEXT NOT NULL DEFAULT 'm',
    "density" TEXT NOT NULL DEFAULT 'comfort',
    "contrast" BOOLEAN NOT NULL DEFAULT false,
    "motion" BOOLEAN NOT NULL DEFAULT true,
    "mentor" BOOLEAN NOT NULL DEFAULT true,
    "remember" BOOLEAN NOT NULL DEFAULT true,
    "lastView" TEXT,
    "title" TEXT NOT NULL DEFAULT '',
    "avatarPath" TEXT,
    "notifReview" BOOLEAN NOT NULL DEFAULT true,
    "notifOk" BOOLEAN NOT NULL DEFAULT true,
    "notifBad" BOOLEAN NOT NULL DEFAULT true,
    "quietOn" BOOLEAN NOT NULL DEFAULT false,
    "quietFrom" TEXT NOT NULL DEFAULT '22:00',
    "quietTo" TEXT NOT NULL DEFAULT '08:00',
    "cmdK" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "actor" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "target" TEXT,
    "detail" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");
