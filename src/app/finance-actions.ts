"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { rateOf, setSetting } from "@/lib/finance";

type Res = { ok?: boolean; error?: string; msg?: string };
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const T39 = "Noto'g'ri format.";
const T21 = "Bu oy uchun shartnoma to'lovi allaqachon yozilgan.";
const NO_RATE = "Bu oy uchun $ kursi kiritilmagan — avval yuqorida \"1 $ = … so'm\" ni saqlang.";

function intIn(v: unknown, max: number): number | null {
  const s = String(v ?? "").replace(/\s/g, "");
  if (s === "") return null;
  const n = Number(s);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
}
const cur = (v: unknown) => (String(v) === "USD" ? "USD" : "UZS");
const note = (v: unknown) => String(v ?? "").trim().slice(0, 200);
const done = () => revalidatePath("/analitika");

async function needRate(month: string, currency: string) {
  return currency === "USD" && !(await rateOf(month));
}

/** F24: 1 $ = N so'm (oy uchun) */
export async function saveRate(month: string, rate: string): Promise<Res> {
  await requireUser();
  const r = intIn(rate, 1_000_000);
  if (!MONTH.test(month) || !r || r < 100) return { error: "Kurs: butun son (masalan 12850)" };
  await db.exchangeRate.upsert({ where: { month }, create: { month, rate: r }, update: { rate: r } });
  done();
  return { ok: true, msg: "Kurs saqlandi." };
}

/** Ko'rsatish valyutasi (so'm | $) — butun platformada */
export async function setDisplayCurrency(c: string) {
  await requireUser();
  (await cookies()).set("cur", c === "USD" ? "USD" : "UZS", { path: "/", maxAge: 3600 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}

/** R2: AI obuna oylik narxi (so'm) — faqat Admin */
export async function saveAiCost(v: string): Promise<Res> {
  const u = await requireUser();
  if (u.role !== "admin") return { error: "Faqat administrator" };
  const n = intIn(v, 10_000_000_000);
  if (n === null) return { error: T39 };
  await setSetting("ai_subscription_monthly_cost", String(n));
  done();
  return { ok: true, msg: "AI obuna narxi saqlandi." };
}

// ── Daromad (S9) ──
function incomeFrom(fd: FormData) {
  const type = String(fd.get("type"));
  if (!["contract", "extra", "ad_commission"].includes(type)) return { error: T39 };
  const amount = intIn(fd.get("amount"), 10_000_000_000);
  if (amount === null || amount === 0) return { error: "Summa: butun son, 0 dan katta" };
  const status = String(fd.get("status")) === "paid" ? "paid" : "unpaid";
  const paidDate = String(fd.get("paidDate") ?? "");
  const dueDate = String(fd.get("dueDate") ?? "");
  if (paidDate && !DATE.test(paidDate)) return { error: T39 };
  if (dueDate && !DATE.test(dueDate)) return { error: T39 };
  return {
    data: {
      type, amount, currency: cur(fd.get("currency")), status, note: note(fd.get("note")),
      paidDate: status === "paid" ? paidDate || null : null, dueDate: dueDate || null,
    },
  };
}

export async function addIncome(brandId: number, month: string, fd: FormData): Promise<Res> {
  await requireUser();
  if (!MONTH.test(month)) return { error: T39 };
  const r = incomeFrom(fd);
  if (!r.data) return { error: r.error };
  if (await needRate(month, r.data.currency)) return { error: NO_RATE };
  if (r.data.type === "contract" && (await db.incomeEntry.findFirst({ where: { brandId, month, type: "contract" } }))) return { error: T21 };
  await db.incomeEntry.create({ data: { ...r.data, brandId, month } });
  done();
  return { ok: true, msg: "Daromad qo'shildi." };
}

export async function updateIncome(id: number, fd: FormData): Promise<Res> {
  await requireUser();
  const old = await db.incomeEntry.findUniqueOrThrow({ where: { id } });
  const r = incomeFrom(fd);
  if (!r.data) return { error: r.error };
  if (await needRate(old.month, r.data.currency)) return { error: NO_RATE };
  if (r.data.type === "contract" && old.type !== "contract" && (await db.incomeEntry.findFirst({ where: { brandId: old.brandId, month: old.month, type: "contract" } }))) return { error: T21 };
  await db.incomeEntry.update({ where: { id }, data: r.data });
  done();
  return { ok: true, msg: "Saqlandi." };
}

export async function toggleIncomePaid(id: number, today: string): Promise<Res> {
  await requireUser();
  const x = await db.incomeEntry.findUniqueOrThrow({ where: { id } });
  const paid = x.status !== "paid";
  await db.incomeEntry.update({ where: { id }, data: { status: paid ? "paid" : "unpaid", paidDate: paid ? (DATE.test(today) ? today : null) : null } });
  done();
  return { ok: true, msg: paid ? "To'langan deb belgilandi." : "To'lanmagan deb belgilandi." };
}

export async function deleteIncome(id: number): Promise<Res> {
  await requireUser();
  await db.incomeEntry.delete({ where: { id } });
  done();
  return { ok: true, msg: "O'chirildi." };
}

/** F17: "Shartnoma to'lovini yozish" — shu oyda bor bo'lsa T21 */
export async function recordContract(brandId: number, month: string): Promise<Res> {
  await requireUser();
  if (!MONTH.test(month)) return { error: T39 };
  const b = await db.brand.findUniqueOrThrow({ where: { id: brandId } });
  if (b.contractFee <= 0) return { error: "Shartnoma narxi 0 — brend sozlamalarida kiriting." };
  if (await needRate(month, b.contractCurrency)) return { error: NO_RATE };
  const res = await db.$transaction(async (tx) => {
    if (await tx.incomeEntry.findFirst({ where: { brandId, month, type: "contract" } })) return false;
    await tx.incomeEntry.create({
      data: { brandId, month, type: "contract", amount: b.contractFee, currency: b.contractCurrency, status: "unpaid", dueDate: `${month}-${String(b.paymentDay || 5).padStart(2, "0")}`, note: "Oylik shartnoma" },
    });
    return true;
  });
  if (!res) return { error: T21 };
  done();
  return { ok: true, msg: "Shartnoma to'lovi yozildi (to'lanmagan)." };
}

// ── Xarajat ──
function expenseFrom(fd: FormData) {
  const category = String(fd.get("category"));
  if (!["ai", "ads", "ad_transit", "other"].includes(category)) return { error: T39 };
  const amount = intIn(fd.get("amount"), 10_000_000_000);
  if (amount === null || amount === 0) return { error: "Summa: butun son, 0 dan katta" };
  return { data: { category, amount, currency: cur(fd.get("currency")), note: note(fd.get("note")) } };
}
export async function addExpense(brandId: number, month: string, fd: FormData): Promise<Res> {
  await requireUser();
  if (!MONTH.test(month)) return { error: T39 };
  const r = expenseFrom(fd);
  if (!r.data) return { error: r.error };
  if (await needRate(month, r.data.currency)) return { error: NO_RATE };
  await db.expenseEntry.create({ data: { ...r.data, brandId, month } });
  done();
  return { ok: true, msg: "Xarajat qo'shildi." };
}
export async function updateExpense(id: number, fd: FormData): Promise<Res> {
  await requireUser();
  const old = await db.expenseEntry.findUniqueOrThrow({ where: { id } });
  const r = expenseFrom(fd);
  if (!r.data) return { error: r.error };
  if (await needRate(old.month, r.data.currency)) return { error: NO_RATE };
  await db.expenseEntry.update({ where: { id }, data: r.data });
  done();
  return { ok: true, msg: "Saqlandi." };
}
export async function deleteExpense(id: number): Promise<Res> {
  await requireUser();
  await db.expenseEntry.delete({ where: { id } });
  done();
  return { ok: true, msg: "O'chirildi." };
}

// ── Xodim vaqti (V14) ──
function staffFrom(fd: FormData) {
  const personName = String(fd.get("personName") ?? "").trim();
  if (personName.length < 2 || personName.length > 60) return { error: "Ism 2–60 belgi" };
  const hours = Number(String(fd.get("hours") ?? "").replace(",", "."));
  if (!(hours >= 0.5 && hours <= 744 && Number.isInteger(hours * 2))) return { error: "Soat: 0.5–744, 0.5 qadam" };
  const rate = intIn(fd.get("rate"), 10_000_000);
  if (rate === null) return { error: "Stavka: butun son 0–10 000 000" };
  return { data: { personName, role: note(fd.get("role")).slice(0, 60), hours, rate, currency: cur(fd.get("currency")) } };
}
export async function addStaff(brandId: number, month: string, fd: FormData): Promise<Res> {
  await requireUser();
  if (!MONTH.test(month)) return { error: T39 };
  const r = staffFrom(fd);
  if (!r.data) return { error: r.error };
  if (await needRate(month, r.data.currency)) return { error: NO_RATE };
  await db.staffEntry.create({ data: { ...r.data, brandId, month } });
  done();
  return { ok: true, msg: "Xodim vaqti qo'shildi." };
}
export async function updateStaff(id: number, fd: FormData): Promise<Res> {
  await requireUser();
  const old = await db.staffEntry.findUniqueOrThrow({ where: { id } });
  const r = staffFrom(fd);
  if (!r.data) return { error: r.error };
  if (await needRate(old.month, r.data.currency)) return { error: NO_RATE };
  await db.staffEntry.update({ where: { id }, data: r.data });
  done();
  return { ok: true, msg: "Saqlandi." };
}
export async function deleteStaff(id: number): Promise<Res> {
  await requireUser();
  await db.staffEntry.delete({ where: { id } });
  done();
  return { ok: true, msg: "O'chirildi." };
}
