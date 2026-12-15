/** v2.7-port P4: Studiya Bosh vidjetlari — ro'yxat (registry) va har foydalanuvchi joylashuvi.
 *
 * Yangi vidjet qo'shish (boshqa paketlar):
 *   1) O'z faylingizda server komponent yozing, masalan `src/app/(app)/studio/<bo'lim>/widget.tsx`:
 *        export default async function MyWidget({ ctx }: { ctx: WidgetCtx }) { ... return <div className="st-w">…</div>; }
 *   2) Shu faylda ro'yxatga yozing:
 *        registerWidget({ id: "my", name: "Mening vidjetim", desc: "Nima ko'rsatadi", icon: "star",
 *                         sizes: ["s", "m", "l"], def: "m", render: (ctx) => <MyWidget ctx={ctx} /> });
 *   3) `src/app/(app)/studio/widgets-extra.ts` ga bitta qator qo'shing: `import "@/app/(app)/studio/<bo'lim>/widget";`
 *   Vidjet galereyada ("Qo'shish") paydo bo'ladi; `defaultOn: true` bo'lsa darhol Bosh'da ko'rinadi.
 *   Karta tashqi ko'rinishi: `.st-w` (shisha karta, balandlik qatorga cho'ziladi). O'lcham CSS'da: `.bw-s/.bw-m/.bw-l`
 *   yoki konteyner so'rovi (`@container bw (max-width: 300px)`).
 */
import type { ReactNode } from "react";

export type WSize = "s" | "m" | "l";
export type WidgetCtx = {
  userId: number;
  brand: { id: number; slug: string; name: string } | null;
  brands: { id: number; slug: string; name: string }[];
  today: string;
  /** havolaga joriy profil (?brand=) ni qo'shadi */
  q: (href: string) => string;
};
export type WidgetDef = {
  id: string;
  name: string;
  desc: string;
  icon: string;
  sizes: WSize[];
  def: WSize;
  /** katta ekranda doim to'liq kenglik */
  wide?: boolean;
  /** Bosh'da standart ko'rinadimi (false — faqat galereyada) */
  defaultOn?: boolean;
  render: (ctx: WidgetCtx) => ReactNode | Promise<ReactNode>;
};
export type WidgetMeta = Omit<WidgetDef, "render">;
export type Layout = { order: string[]; hidden: string[]; size: Record<string, WSize> };

const REG = new Map<string, WidgetDef>();
/** Vidjetni ro'yxatga yozish (bir xil id qayta yozilsa — oxirgisi qoladi) */
export function registerWidget(w: WidgetDef) {
  if (!/^[a-z][a-z0-9-]{1,30}$/.test(w.id) || !w.sizes.includes(w.def)) throw new Error(`Vidjet noto'g'ri: ${w.id}`);
  REG.set(w.id, { defaultOn: true, ...w });
}
export const widgets = () => [...REG.values()];
export const metaOf = (w: WidgetDef): WidgetMeta => { const { render: _r, ...m } = w; void _r; return m; };

/** Saqlangan JSON → toza joylashuv (noma'lum id va o'lchamlar tashlanadi) */
export function parseLayout(json: string | null | undefined, defs: WidgetMeta[]): Layout {
  let raw: Partial<Layout> = {};
  try { raw = JSON.parse(json || "{}") ?? {}; } catch { raw = {}; }
  return cleanLayout(raw, defs);
}
export function cleanLayout(raw: Partial<Layout>, defs: WidgetMeta[]): Layout {
  const ids = new Set(defs.map((d) => d.id));
  const arr = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && ids.has(x)))] : []);
  const size: Record<string, WSize> = {};
  for (const [k, v] of Object.entries(raw.size && typeof raw.size === "object" ? raw.size : {})) {
    const d = defs.find((x) => x.id === k);
    if (d && d.sizes.includes(v as WSize)) size[k] = v as WSize;
  }
  return { order: arr(raw.order), hidden: arr(raw.hidden), size };
}

/** Ko'rinadigan tartib: saqlangan tartib + yangi standart vidjetlar o'z standart joyiga (oxiriga emas) */
export function plan(l: Layout, defs: WidgetMeta[]): { shown: string[]; rest: string[] } {
  const std = defs.filter((d) => d.defaultOn !== false).map((d) => d.id);
  const seq = l.order.filter((i) => defs.some((d) => d.id === i));
  std.forEach((id, n) => {
    if (seq.includes(id)) return;
    let at = -1;
    for (let k = n - 1; k >= 0 && at < 0; k--) at = seq.indexOf(std[k]);
    seq.splice(at + 1, 0, id);
  });
  const hidden = new Set(l.hidden);
  const shown = seq.filter((i) => !hidden.has(i) && (std.includes(i) || l.order.includes(i)));
  return { shown, rest: defs.map((d) => d.id).filter((i) => !shown.includes(i)) };
}
export const sizeOf = (l: Layout, d: WidgetMeta): WSize => (d.sizes.includes(l.size[d.id]) ? l.size[d.id] : d.def);

/** Qator-qadoqlash (manba): har qator to'liq to'ladi, bo'sh joy eng kichik vidjetga beriladi.
 *  Keng ekran: 12 ustun (s=4, m=6, l/wide=12). Telefon: 2 ustun (s=1, m/l=2). Natija: har vidjetga span va ko'rinish tartibi. */
export function pack(items: { id: string; sz: WSize; wide?: boolean }[], wideScreen: boolean): Record<string, { span: number; order: number }> {
  const C = wideScreen ? 12 : 2;
  const spanOf = (x: { sz: WSize; wide?: boolean }) => (wideScreen ? (x.wide || x.sz === "l" ? 12 : x.sz === "s" ? 4 : 6) : x.sz === "s" ? 1 : 2);
  const q = items.map((x) => ({ id: x.id, n: Math.min(C, spanOf(x)) }));
  const out: Record<string, { span: number; order: number }> = {};
  let o = 0;
  while (q.length) {
    const row = [q.shift()!];
    let used = row[0].n;
    for (let i = 0; i < q.length && used < C;) {
      if (used + q[i].n <= C) { used += q[i].n; row.push(q.splice(i, 1)[0]); continue; }
      i++; if (i > 3) break; // uzoqdan tortmaymiz — tartib deyarli saqlanadi
    }
    for (let left = C - used; left > 0; left--) {
      let k = 0;
      row.forEach((x, j) => { if (x.n < row[k].n || (x.n === row[k].n && j > k)) k = j; });
      row[k].n++;
    }
    for (const x of row) out[x.id] = { span: x.n, order: o++ };
  }
  return out;
}
