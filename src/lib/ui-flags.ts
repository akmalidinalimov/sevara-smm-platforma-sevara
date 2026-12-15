import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, ensureDir } from "@/lib/agent/paths";

/** v2.5 Studiya rejimi (manba ish uslubi). Umumiy sozlama, DATA_DIR/ui-flags.json — baza o'zgarmaydi, bir bosishda qaytadi. */
export type UiFlags = { studio: boolean; hidden: string[] };
export const HIDEABLE = [
  { href: "/pipeline", label: "Pipeline" },
  { href: "/hamkorlar", label: "Hamkorlar" },
  { href: "/akademiya", label: "Akademiya" },
];
const DEF: UiFlags = { studio: true, hidden: ["/pipeline", "/hamkorlar", "/akademiya"] };
const FILE = () => path.join(DATA_DIR, "ui-flags.json");
export function uiFlags(): UiFlags {
  try { return { ...DEF, ...JSON.parse(fs.readFileSync(FILE(), "utf8")) }; } catch { return { ...DEF }; }
}
export function setUiFlags(v: Partial<UiFlags>) {
  ensureDir(DATA_DIR);
  fs.writeFileSync(FILE(), JSON.stringify({ ...uiFlags(), ...v }));
}
/** Bosh sahifa: Studiya rejimida /studio (manba "Bosh"), eski ko'rinishda /dashboard */
export const homePath = () => (uiFlags().studio ? "/studio" : "/dashboard");
/** Studiya rejimida takror bo'limlar yangi bo'limga o'tadi (ma'lumot va sahifa saqlanadi: ?full=1 bilan eski sahifa ochiladi) */
export async function studioGo(sp: Promise<object>, to: string) {
  if (!uiFlags().studio) return;
  const s = (await sp) as { full?: string; brand?: string };
  if (s.full === "1") return;
  const { redirect } = await import("next/navigation");
  redirect(s.brand ? `${to}${to.includes("?") ? "&" : "?"}brand=${encodeURIComponent(s.brand)}` : to);
}
