/** v2.5 Studiya rejimi — umumiy yordamchilar (faqat o'qish; ma'lumot tuzilmasi o'zgarmaydi) */
export type K = "pub" | "ok" | "wait" | "err" | "plan";
/** Platforma holati → kalendar rangi (manba: joylandi / tayyor / kutyapti / xato / rejada) */
export const kOf = (status: string, chainState?: string): K =>
  status === "published" ? "pub" : status === "approved" ? "ok" : status === "in_review" || status === "client_review" ? "wait"
  : status === "changes_requested" || chainState === "failed" ? "err" : "plan";
export const K_LABEL: Record<K, string> = { pub: "Joylandi", ok: "Tasdiqlandi", wait: "Tasdiq kutyapti", err: "Qayta ishlash", plan: "Rejada" };
export const K_DESC: Record<K, string> = { pub: "Instagramga chiqdi", ok: "Tasdiqlangan, joylash kutilmoqda", wait: "Sizning tasdig'ingizni kutyapti", err: "Tuzatish kerak yoki xato", plan: "G'oya yoki yaratilmoqda" };
export const K_RANK: K[] = ["err", "wait", "ok", "plan", "pub"];

/** Muqova: slaydlar versiyasining 1-rasmi yoki video posteri (MEDIA_DIR ga nisbatan) */
export function coverOf(versions: { kind: string; payloadJson: string }[]): string | null {
  for (const v of versions) {
    try {
      const p = JSON.parse(v.payloadJson);
      if (v.kind === "slides" && p?.slides?.[0]?.png) return p.slides[0].png;
      if (v.kind === "video" && p?.poster) return p.poster;
    } catch { /* buzilgan versiya — muqovasiz */ }
  }
  return null;
}
export const isVideo = (format: string) => format === "reels" || format === "stories";
export const OY = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];
export const OYF = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
export const HAFTA = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
export const addDays = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const wd = (d: string) => (new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7;
export const dmy = (d: string) => `${Number(d.slice(8))} ${OY[Number(d.slice(5, 7)) - 1]}`;

/** agent ikonlari (Bosh va Jamoa) */
export const AG_IC: Record<string, string> = { "cf-analyst": "chart", "cf-ideagen": "spark", "reels-writer": "text", "motion-designer": "play", "carousel-designer": "copy", "cf-critic": "check", "cf-trainer": "idea", "cf-assistant": "chat", "qa-reviewer": "check", strategist: "cal", copywriter: "edit", "brand-analyst": "user", "montage-editor": "play", "idea-refiner": "idea" };
