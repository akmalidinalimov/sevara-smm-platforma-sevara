import { NextResponse } from "next/server";
import { runAll } from "@/lib/checks.mjs";
import { db } from "@/lib/db";


export async function GET(req: Request) {
  const ping = new URL(req.url).searchParams.get("ping") === "1";
  const checks = await runAll({ ping });
  try {
    await db.appMeta.upsert({ where: { key: "last_health" }, update: { value: new Date().toISOString() }, create: { key: "last_health", value: new Date().toISOString() } });
    const row = checks.find((c: { id: string }) => c.id === "db");
    if (row) Object.assign(row, { ok: true, detail: row.detail + " · yozish/o'qish ishlaydi" });
  } catch (e) {
    const row = checks.find((c: { id: string }) => c.id === "db");
    if (row) Object.assign(row, { ok: false, detail: "ulanib bo'lmadi: " + String(e).slice(0, 120), fix: "npm run db:migrate" });
  }
  return NextResponse.json({ ok: checks.every((c: { ok: boolean }) => c.ok), checks });
}
