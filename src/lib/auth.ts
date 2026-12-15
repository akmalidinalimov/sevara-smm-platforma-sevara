import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";

const COOKIE = "sid";
const DAYS = 14;

export function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(pw, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(pw: string, stored: string) {
  const [, salt, hash] = stored.split("$");
  if (!salt || !hash) return false;
  const h = crypto.scryptSync(pw, salt, 64);
  return crypto.timingSafeEqual(h, Buffer.from(hash, "hex"));
}

export async function createSession(userId: number) {
  const id = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await db.session.create({ data: { id, userId, expiresAt } });
  (await cookies()).set(COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", expires: expiresAt });
}

export async function destroySession() {
  const c = await cookies();
  const id = c.get(COOKIE)?.value;
  if (id) await db.session.deleteMany({ where: { id } });
  c.delete(COOKIE);
}

// NO_LOGIN=1 (ega so'rovi, vaqtinchalik): faqat shu kompyuterdan (localhost) kirilganda parolsiz,
// bazadagi birinchi faol admin sifatida. Boshqa manzildan yoki proxy orqali kelsa — oddiy login.
async function noLoginUser() {
  if (process.env.NO_LOGIN !== "1") return null;
  const h = await headers();
  const host = (h.get("host") ?? "").replace(/:\d+$/, "").toLowerCase();
  if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) return null;
  return db.user.findFirst({ where: { role: "admin", status: "active" }, orderBy: { id: "asc" } });
}

export async function currentUser() {
  const auto = await noLoginUser();
  if (auto) return auto;
  const id = (await cookies()).get(COOKIE)?.value;
  if (!id) return null;
  const s = await db.session.findUnique({ where: { id }, include: { user: true } });
  if (!s || s.expiresAt < new Date() || s.user.status !== "active") return null;
  return s.user;
}

export async function requireUser() {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}
