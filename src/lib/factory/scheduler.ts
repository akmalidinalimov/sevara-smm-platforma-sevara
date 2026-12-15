import { db } from "@/lib/db";
import { getSetting, lastOf, stampLast, tashkentNow, type FactoryJob } from "./core";

/**
 * Kontent zavodi ichki jadvali (F76). Server ichida daqiqada bir tekshiradi — tashqi cron kerak emas,
 * serverga ko'chirilganda ham shunday ishlaydi. O'chirish: .env FACTORY_SCHEDULER=0 yoki brendda "Avtopilot" o'chiq.
 */
const g = globalThis as unknown as { __cfTimer?: NodeJS.Timeout; __cfBusy?: boolean };

export function startScheduler() {
  if (process.env.FACTORY_SCHEDULER === "0" || g.__cfTimer) return;
  g.__cfTimer = setInterval(() => void schedulerTick(), 60_000);
  setTimeout(() => void schedulerTick(), 15_000);
}

/** due: shu job hozir ishlashi kerakmi (lastJson bo'yicha kuniga/haftasiga bir marta) */
export function isDue(job: Pick<FactoryJob, "every" | "at" | "weekday">, last: string | undefined, now = new Date()) {
  const t = tashkentNow(now);
  if (job.every === "minute") return true;
  if (job.at && t.hm < job.at) return false;
  if (job.every === "weekly" && t.weekday !== (job.weekday ?? 0)) return false;
  return last !== t.date;
}

export async function schedulerTick(now = new Date()) {
  if (g.__cfBusy) return;
  g.__cfBusy = true;
  try {
    const { JOBS } = await import("./registry");
    const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" } });
    const t = tashkentNow(now);
    let globalDone = false;
    for (const b of brands) {
      const s = await getSetting(b.id);
      if (!s.enabled) continue;
      const last = lastOf(s);
      for (const job of JOBS) {
        if (job.autopilot && !s.autopilot) continue;
        if (job.global && globalDone) continue;
        if (!isDue(job, last[job.name], now)) continue;
        if (job.every !== "minute") await stampLast(b.id, job.name, t.date);
        try { await job.run(b, s); } catch (e) { console.error(`[zavod] ${job.name} (${b.slug}):`, e); }
      }
      globalDone = true;
    }
  } finally {
    g.__cfBusy = false;
  }
}
