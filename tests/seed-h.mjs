// H sinovi: SPEC 12-bo'lim dekabr 2026 moliya misoli
const D = (await import("better-sqlite3")).default;
const db = new D((process.env.TEST_DB ?? "data/app.db")); db.pragma("foreign_keys = ON");
for (const t of ["IncomeEntry", "ExpenseEntry", "StaffEntry", "ExchangeRate"]) db.prepare(`delete from ${t}`).run();
db.prepare("delete from AppMeta where key like 'contract_auto:%'").run();
db.prepare("delete from AgentRun where agent='h-seed'").run();
// boshqa sinovlardan qolgan dekabr runlari hisobga aralashmasin
db.prepare("update AgentRun set finishedAt='2026-10-15T10:00:00.000+00:00' where finishedAt >= '2026-11-30T19:00' and agent!='h-seed'").run();
db.prepare("update Brand set type='client', contractFee=4000000, contractCurrency='UZS', paymentDay=5 where slug='greenleaf'").run();
db.prepare("update Brand set type='internal', contractFee=0 where slug='sevara-shuhratbekovna'").run();
const G = db.prepare("select id from Brand where slug='greenleaf'").get().id;
const S = db.prepare("select id from Brand where slug='sevara-shuhratbekovna'").get().id;
const now = new Date().toISOString();
db.prepare("insert into IncomeEntry (brandId, month, type, note, amount, currency, status, paidDate, dueDate, auto, createdAt) values (?, '2026-12', 'contract', 'Dekabr shartnomasi', 4000000, 'UZS', 'paid', '2026-12-05', '2026-12-05', 0, ?)").run(G, now);
db.prepare("insert into ExpenseEntry (brandId, month, category, note, amount, currency, createdAt) values (?, '2026-12', 'ad_transit', 'Instagram target — mijoz puli', 800000, 'UZS', ?)").run(G, now);
db.prepare("insert into StaffEntry (brandId, month, personName, role, hours, rate, currency, createdAt) values (?, '2026-12', 'Dilnoza', 'mobilograf', 20, 50000, 'UZS', ?)").run(G, now);
const run = db.prepare("insert into AgentRun (purpose, paramsJson, brandId, agent, model, status, progress, finishedAt, createdAt) values ('chain', '{}', ?, 'h-seed', ?, ?, 100, '2026-12-03T10:00:00.000+00:00', ?)");
const many = (b, m, n, st = "succeeded") => { for (let i = 0; i < n; i++) run.run(b, m, st, now); };
many(G, "opus", 10); many(G, "sonnet", 20); many(S, "opus", 4); many(S, "sonnet", 16); many(G, "opus", 2, "failed");
db.prepare("insert into AppMeta (key, value, updatedAt) values ('ai_subscription_monthly_cost', '1000000', ?) on conflict(key) do update set value='1000000'").run(now);
// avto shartnoma belgisi (dekabr yozuvi qo'lda bor)
db.prepare("insert into AppMeta (key, value, updatedAt) values (?, '1', ?)").run(`contract_auto:${G}:2026-12`, now);
console.log(JSON.stringify({ G, S }));
