-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_UserPrefs" (
    "userId" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "lang" TEXT NOT NULL DEFAULT 'uz',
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
INSERT INTO "new_UserPrefs" ("avatarPath", "cmdK", "contrast", "density", "font", "lastView", "mentor", "mode", "motion", "notifBad", "notifOk", "notifReview", "quietFrom", "quietOn", "quietTo", "remember", "size", "theme", "title", "updatedAt", "userId") SELECT "avatarPath", "cmdK", "contrast", "density", "font", "lastView", "mentor", "mode", "motion", "notifBad", "notifOk", "notifReview", "quietFrom", "quietOn", "quietTo", "remember", "size", "theme", "title", "updatedAt", "userId" FROM "UserPrefs";
DROP TABLE "UserPrefs";
ALTER TABLE "new_UserPrefs" RENAME TO "UserPrefs";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
