-- CreateTable
CREATE TABLE "Project" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT '📁',
    "kind" TEXT NOT NULL DEFAULT 'other',
    "brandIds" TEXT NOT NULL DEFAULT '[]',
    "sort" INTEGER NOT NULL DEFAULT 0,
    "archived" BOOLEAN NOT NULL DEFAULT false
);

-- CreateTable
CREATE TABLE "ProjectWeek" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "projectId" INTEGER NOT NULL,
    "week" TEXT NOT NULL,
    "focusJson" TEXT NOT NULL DEFAULT '[]',
    "hoursPlan" INTEGER,
    "hoursFact" INTEGER,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProjectWeek_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Project_key_key" ON "Project"("key");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectWeek_projectId_week_key" ON "ProjectWeek"("projectId", "week");
