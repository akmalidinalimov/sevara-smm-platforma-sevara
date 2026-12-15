// v2.7-port P5 sinov yordamchisi (e2e-bq-p5 chaqiradi): cf-analyst va cf-ideagen (G'oya manbasi) envelope params'ida kuzatuv ma'lumoti bormi.
// Ishlatish: DATABASE_URL=file:./data/test.db npx tsx tests/p5-feed.ts <brandId>
import { db } from "../src/lib/db.ts";
import { HANDLERS } from "../src/lib/factory/registry.ts";
(async () => {
const brand = await db.brand.findUniqueOrThrow({ where: { id: Number(process.argv[2]) } });
const run = { id: 0, purpose: "x" } as never;
const a = await HANDLERS["cf-analyst"].params({ brand, run, params: {} });
const s = await HANDLERS["cf-ideagen-sources"].params({ brand, run, params: { mode: "rival", rivals: [] } });
const m = await HANDLERS["cf-ideagen-sources"].params({ brand, run, params: { mode: "mine", note: "x" } });
console.log(JSON.stringify({ analyst: a.tracked_accounts ?? null, sources: (s.source as { tracked_accounts?: string }).tracked_accounts ?? null, mine: (m.source as { tracked_accounts?: string }).tracked_accounts ?? null }));
process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
