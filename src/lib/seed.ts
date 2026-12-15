import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { PACK_DIR } from "@/lib/agent/paths";
import { SEVARA_RUBRICS } from "@/lib/m11";

// Birinchi ishga tushishda: foydalanuvchilar (SPEC 10 Sample data) va agents-pack'dagi brendlar bazaga.
const BRANDS: Record<string, { name: string; type: string; contentLang: string }> = {
  "sevara-shuhratbekovna": { name: "Sevara Shuhratbekovna", type: "internal", contentLang: "uz" },
  greenleaf: { name: "Greenleaf", type: "client", contentLang: "uz+ru" },
};

const read = (p: string, d = "") => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : d);

export async function ensureSeed() {
  if ((await db.user.count()) === 0) {
    const pw = process.env.ADMIN_INITIAL_PASSWORD || "ChangeMe12345";
    await db.user.create({ data: { login: "admin", name: "Admin", role: "admin", passwordHash: hashPassword(pw) } });
    await db.user.create({ data: { login: "sevara", name: "Sevara Shuhratbekovna", role: "client", passwordHash: hashPassword(pw) } });
  }
  for (const [slug, meta] of Object.entries(BRANDS)) {
    const d = path.join(PACK_DIR, "brands", slug);
    const ex = await db.brand.findUnique({ where: { slug } });
    if (ex) {
      // agents-pack'da haqiqiy profil paydo bo'lsa — faqat hali DEMO (qo'l tegmagan) maydonlarni almashtiradi
      const upd: Record<string, string> = {};
      const bm = read(path.join(d, "brand.md")), im = read(path.join(d, "instruction.md")), km = read(path.join(d, "knowledge.md"));
      if (ex.brandMd.includes("(DEMO)") && bm && !bm.includes("(DEMO)")) upd.brandMd = bm;
      if (ex.instructionMd.includes("(DEMO)") && im && !im.includes("(DEMO)")) upd.instructionMd = im;
      if (ex.knowledgeMd.trim().split("\n").length < 5 && km.trim().split("\n").length >= 5) upd.knowledgeMd = km;
      if (Object.keys(upd).length) await db.brand.update({ where: { slug }, data: upd });
      continue;
    }
    if (!fs.existsSync(d)) continue;
    const products = JSON.parse(read(path.join(d, "products", "products.json"), '{"sites":[],"products":[]}'));
    await db.brand.create({
      data: {
        slug,
        ...meta,
        brandMd: read(path.join(d, "brand.md")),
        instructionMd: read(path.join(d, "instruction.md")),
        knowledgeMd: read(path.join(d, "knowledge.md")),
        kitJson: read(path.join(d, "brand-kit.json"), "{}"),
        audienceJson: read(path.join(d, "audience-activity.json"), "{}"),
        productSites: JSON.stringify(products.sites ?? []),
        products: {
          create: (products.products ?? []).map((p: Record<string, string>) => ({
            code: p.id,
            name: p.name ?? p.id,
            category: p.category ?? "",
            description: p.description ?? "",
            dataJson: JSON.stringify(p),
          })),
        },
      },
    });
  }
}

/** M11 seed (bir marta): Sevara rubrikalari + vaqtinchalik Brand Kit (D61, D65), Greenleaf reklama (F58) */
async function seedM11() {
  if (await db.appMeta.findUnique({ where: { key: "seed_m11" } })) return;
  const sev = await db.brand.findUnique({ where: { slug: "sevara-shuhratbekovna" } });
  if (sev) await db.brand.update({ where: { id: sev.id }, data: { ...(sev.rubricsJson === "[]" ? { rubricsJson: JSON.stringify(SEVARA_RUBRICS) } : {}), kitStatus: "temporary" } });
  const gl = await db.brand.findUnique({ where: { slug: "greenleaf" } });
  if (gl) await db.brand.update({ where: { id: gl.id }, data: { adsEnabled: true } });
  await db.appMeta.create({ data: { key: "seed_m11", value: new Date().toISOString() } });
}

/** v2.2 seed (bir marta): Hamkorlar voronkasi Sevara va Greenleaf'da yoqiladi (D67) */
async function seedV22() {
  if (await db.appMeta.findUnique({ where: { key: "seed_v22" } })) return;
  await db.brand.updateMany({ where: { slug: { in: ["sevara-shuhratbekovna", "greenleaf"] } }, data: { partnersEnabled: true } });
  await db.appMeta.create({ data: { key: "seed_v22", value: new Date().toISOString() } });
}

/** F62 seed (bir marta): Sevaraning 3 loyihasi (D69) */
async function seedProjects() {
  if (await db.appMeta.findUnique({ where: { key: "seed_projects" } })) return;
  const sev = await db.brand.findUnique({ where: { slug: "sevara-shuhratbekovna" } });
  const gl = await db.brand.findUnique({ where: { slug: "greenleaf" } });
  const clients = await db.brand.findMany({ where: { type: "client" }, select: { id: true } });
  const P = [
    { key: "personal", name: "Shaxsiy brend", icon: "🌸", kind: "personal", brandIds: sev ? [sev.id] : [], sort: 1 },
    { key: "team", name: "Greenleaf jamoasi", icon: "🌿", kind: "team", brandIds: gl ? [gl.id] : [], sort: 2 },
    { key: "agency", name: "SMM agentlik", icon: "📊", kind: "agency", brandIds: clients.map((c) => c.id), sort: 3 },
  ];
  for (const p of P) await db.project.upsert({ where: { key: p.key }, create: { ...p, brandIds: JSON.stringify(p.brandIds) }, update: {} });
  await db.appMeta.create({ data: { key: "seed_projects", value: new Date().toISOString() } });
}

/** F61 seed (bir marta): "7 kunlik start" — 1-dars to'liq namuna (ready), 2–7 tuzilma (draft) (D70) */
const LESSON1 = `## Xush kelibsiz! Birinchi kun

Jamoaga qo'shilganingiz — katta qadam. Men ham bir vaqtlar 4 farzand bilan uyda o'tirib, "men ham biror narsa o'rgana olamanmi?" deb o'ylaganman. Bugun shoshilmaymiz: faqat tanishamiz va birinchi kichik ishni qilamiz.

**Bugun nimani bilib olasiz**
1. Jamoamiz qanday ishlaydi: har kim o'z tezligida o'rganadi, savol berish — normal holat.
2. 7 kunlik start nimadan iborat: har kuni 15–20 daqiqalik bitta dars va bitta kichik vazifa.
3. Yordam qayerda: jamoa chati va men — savolingizni yozing, javobsiz qolmaydi.

**Qanday o'qish kerak**
- Har kuni bir xil vaqt tanlang (masalan, bolalar uxlagandan keyin).
- Darsni o'qing, vazifani bajaring, chatga qisqa xabar yozing.
- Ulgurmasangiz — ertaga davom etasiz. Bu poyga emas.

**Bugungi vazifa**
Jamoa chatida o'zingizni tanishtiring: ismingiz, qayerdansiz va nima uchun o'rganishni boshladingiz (2–3 gap).

Sizni jamoada ko'rganimdan xursandman. Birga o'rganamiz! 🌿`;
const LESSONS: { day: number; title: string; kind: string; outline: string; minutes: number }[] = [
  { day: 1, title: "Xush kelibsiz: jamoa va birinchi qadam", kind: "lesson", outline: "Jamoa qanday ishlaydi\n7 kunlik start tuzilmasi\nYordam qayerda", minutes: 15 },
  { day: 2, title: "Mahsulotni o'zingiz sinab ko'ring", kind: "lesson", outline: "Nega avval o'zingiz ishlatasiz\nQaysi mahsulotdan boshlash\nHis-tuyg'ularni yozib borish", minutes: 15 },
  { day: 3, title: "Instagram profilingizni tayyorlash", kind: "task", outline: "Ism va bio\nAvatar — yuzingiz ko'rinsin\n3 ta birinchi stories", minutes: 20 },
  { day: 4, title: "Birinchi hikoyangizni yozing", kind: "task", outline: "Nega boshladim — real hikoya\nNimani ulashmaslik (farzand ismlari, daromad)\nPost yoki stories shaklida", minutes: 20 },
  { day: 5, title: "Direct'da birinchi javob", kind: "script", outline: "Salomlashish va savol\nQiziqishni aniqlash\nKeyingi qadamni taklif qilish", minutes: 15 },
  { day: 6, title: "E'tirozlarga xotirjam javob", kind: "script", outline: "Vaqtim yo'q\nPul kerak\nBu tarmoq marketingmi?\nOilam qarshi\nUddalay olmayman", minutes: 20 },
  { day: 7, title: "Haftani yakunlash va keyingi reja", kind: "lesson", outline: "Nimani o'rgandim\nKeyingi hafta uchun 3 maqsad\nUstoz bilan suhbat", minutes: 15 },
];
async function seedAcademy() {
  if (await db.appMeta.findUnique({ where: { key: "seed_academy" } })) return;
  if (!(await db.lesson.count())) {
    for (const l of LESSONS) {
      await db.lesson.create({
        data: {
          ...l, sort: l.day,
          ...(l.day === 1 ? { bodyMd: LESSON1, task: "Jamoa chatida o'zingizni 2–3 gapda tanishtiring", questionsJson: JSON.stringify(["Nima uchun o'rganishni boshladingiz?", "Kuniga qaysi vaqtni darsga ajratasiz?", "Kimdan yordam so'raysiz?"]), status: "ready" } : {}),
        },
      });
    }
  }
  await db.appMeta.create({ data: { key: "seed_academy", value: new Date().toISOString() } });
}

let synced = false;
/** Har server jarayonida bir marta: yangi brendlar va DEMO → haqiqiy profil (NO_LOGIN rejimida login sahifasi ochilmaydi) */
export async function seedOnce() {
  if (synced) return;
  synced = true;
  await ensureSeed().then(seedM11).then(seedV22).then(seedProjects).then(seedAcademy).catch(() => { synced = false; });
}
