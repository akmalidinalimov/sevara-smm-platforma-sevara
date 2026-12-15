import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

const g = globalThis as unknown as { prisma?: PrismaClient };

function make() {
  const url = process.env.DATABASE_URL ?? "file:./data/app.db";
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
}

export const db = g.prisma ?? make();
if (process.env.NODE_ENV !== "production") g.prisma = db;
