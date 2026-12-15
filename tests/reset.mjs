const D = (await import("better-sqlite3")).default;
const db = new D((process.env.TEST_DB ?? "data/app.db"));
db.pragma("foreign_keys = ON");
db.prepare("delete from ContentItem where planMonth='2027-01'").run();
db.prepare("delete from MonthPlan").run();
db.prepare("delete from ContentItem where title like 'G-sinov%'").run();
db.prepare("delete from Brand where slug like 'bahor-kafesi%'").run();
db.prepare("delete from ContentItem where production in ('montage','expert')").run();
db.prepare("delete from StyleRef").run();
const fs = await import("node:fs");
db.prepare("update Brand set audienceJson=? where slug='greenleaf'").run(fs.readFileSync("agents-pack/brands/greenleaf/audience-activity.json","utf8"));
db.prepare("update UserPrefs set lastView=null, lang='uz'").run();
db.prepare("delete from AppMeta where key in ('pkg_default','night_from','night_to','run_limit','agent_models','claude_ping')").run();
// M11
for (const t of ["ProfileAudit", "AdPlan", "BrandGoal"]) { try { db.prepare(`delete from ${t}`).run(); } catch { /* jadval yo'q */ } }
try { db.prepare("delete from MediaAsset where type='profile_shot'").run(); db.prepare("delete from ContentItem where placement='ad' or title like 'Boshlang''ich post%'").run(); db.prepare("delete from Product where code like 'm11-%'").run(); db.prepare("delete from ContentItem where planItem=1 and rubric is not null").run(); } catch { /* */ }
// M12 (v2.2)
for (const t of ["PartnerLead", "PartnerKit"]) { try { db.prepare(`delete from ${t}`).run(); } catch { /* jadval yo'q */ } }
try { db.prepare("delete from ContentItem where ideaText like 'Hamkor%'").run(); } catch { /* */ }
// F61: a'zolar o'chadi, 2–7 darslar seed holatiga (qoralama, matnsiz); 1-dars namunasi tegilmaydi
try { db.prepare("delete from TeamMember").run(); db.prepare("update Lesson set status='draft', bodyMd='', task='', questionsJson='[]', runId=null where day > 1").run(); db.prepare("update Lesson set status='ready' where day = 1").run(); } catch { /* */ }
// M13
try { db.prepare("delete from ProjectWeek").run(); db.prepare("delete from Project where kind='other'").run(); db.prepare("update Project set archived=0").run(); } catch { /* */ }
// Kontent zavodi (v2.4): zavod jadvallari va zavod yaratgan kontent (ideaText "[zavod:" bilan boshlanadi)
// zavod B sinovi: Sevara IG handle bo'sh bo'lishi kerak (D78) — boshqa sinovlar o'zi yozadi
try { db.prepare("update Brand set igHandle=null where slug='sevara-shuhratbekovna'").run(); } catch { /* */ }
for (const t of ["CfSeries", "CfIdea", "CfInsight", "CfRule", "CfWeek", "CfMessage", "CfSetting"]) { try { db.prepare(`delete from ${t}`).run(); } catch { /* jadval yo'q */ } }
try { db.prepare("delete from ContentItem where ideaText like '[zavod:%'").run(); db.prepare("delete from AgentRun where purpose like 'cf-%'").run(); } catch { /* */ }
// v2.5 Studiya rejimi: eski sinovlar klassik ko'rinishda (yon menyu, hech narsa yashirilmagan); e2e-studio o'zi yoqadi
try { db.prepare("delete from ContentItem where ideaText like '[demo]%'").run(); } catch { /* */ }
{ const path = await import("node:path"); const dd = path.resolve(process.env.DATA_DIR || "../ai-smm-data"); fs.mkdirSync(dd, { recursive: true });
  fs.writeFileSync(path.join(dd, "ui-flags.json"), JSON.stringify(process.env.UI_STUDIO === "1" ? { studio: true, hidden: ["/pipeline", "/hamkorlar", "/akademiya"] } : { studio: false, hidden: [] })); }
// v2.7-port P1: brend savolnomasi/DNK qoralamasi
try { db.prepare("delete from CfBrandProfile").run(); } catch { /* jadval yo'q */ }
// v2.7-port P2 (Kontent oqimi): Kf* jadvallari va sinov kontenti
for (const t of ["KfItem", "KfNote", "KfIdea", "KfTrack", "KfBrand"]) { try { db.prepare(`delete from ${t}`).run(); } catch { /* jadval yo'q */ } }
try { db.prepare("delete from ContentItem where ideaText like '[kf-test]%'").run(); } catch { /* */ }
// v2.7-port P4: Bosh vidjetlari standart joylashuvda, sarlavha shrifti standart
try { db.prepare("delete from StudioUi").run(); } catch { /* jadval yo'q */ }
// v2.7-port P3: Videomontaj markazi va Uslub o'rgatish jadvallari, o'rganilgan skill papkalari
for (const t of ["MjAsset", "MjJob", "MjTemplate", "MjSample"]) { try { db.prepare(`delete from ${t}`).run(); } catch { /* jadval yo'q */ } }
try { db.prepare("delete from ContentItem where ideaText like '[mj-test]%'").run(); db.prepare("delete from AgentRun where purpose like 'mj-%'").run(); } catch { /* */ }
{ const path = await import("node:path"); const sd = path.resolve("agents-pack/.claude/skills"); try { for (const d of fs.readdirSync(sd)) if (/^learned-\d+$/.test(d)) fs.rmSync(path.join(sd, d), { recursive: true, force: true }); } catch { /* */ } }
// v2.7-port P5: kuzatuv akkauntlari va hisobot, sinov kontenti
for (const t of ["KzAccount", "KzReport"]) { try { db.prepare(`delete from ${t}`).run(); } catch { /* jadval yo'q */ } }
try { db.prepare("delete from ContentItem where ideaText like '[kz-test]%'").run(); } catch { /* */ }
// v2.7-port P6 (Jamoa): lenta, prompt tahrirlari, trener/Nazoratchi sozlamalari, prompt ustqatlamalari (sinov DATA_DIR)
for (const t of ["JmEvent", "JmEdit"]) { try { db.prepare(`delete from ${t}`).run(); } catch { /* jadval yo'q */ } }
try { db.prepare("delete from AppMeta where key like 'jamoa_%'").run(); } catch { /* */ }
try { db.prepare("delete from ContentItem where title like 'P6 dars sinovi%'").run(); } catch { /* */ }
{ const path = await import("node:path"); fs.rmSync(path.join(path.resolve(process.env.DATA_DIR || "../ai-smm-data"), "agent-overrides"), { recursive: true, force: true }); }
// v2.7-port P7 (Umumiy studiya): uslublar, brend-kitlar, shablonlar, us-* ishlari (MjJob yuqorida tozalangan), sozlama fayli
for (const t of ["UsStyle", "UsKit", "UsTemplate"]) { try { db.prepare(`delete from ${t}`).run(); } catch { /* jadval yo'q */ } }
try { db.prepare("delete from AgentRun where purpose like 'us-%'").run(); } catch { /* */ }
{ const path = await import("node:path"); fs.rmSync(path.join(path.resolve(process.env.DATA_DIR || "../ai-smm-data"), "umumiy-studiya.json"), { force: true }); }
console.log("reset ok");
