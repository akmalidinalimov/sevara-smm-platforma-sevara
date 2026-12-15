import Link from "next/link";
import { db } from "@/lib/db";
import { getSetting, nextMonday, parseJson, tashkentNow } from "@/lib/factory/core";
import { LENGTHS, STATE_LABEL, dayOf, readCritic, syncBrand, weekIdeas, type Hook } from "@/lib/factory/ishlab";
import { ActBtn, HookPick } from "./ishlab-buttons";
import type { ZavodBrand, ZavodTab } from "./types";

const FORMAT: Record<string, string> = { reels: "Reels", carousel: "Karusel", post: "Post", stories: "Stories" };
const FUNNEL: Record<string, string> = { attention: "E'tibor", trust: "Ishonch", sale: "Sotuv" };
const DAYS = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];
const dayName = (d: string) => DAYS[new Date(d + "T00:00:00Z").getUTCDay()];
const len = (l: string | null) => (l && l in LENGTHS ? LENGTHS[l as keyof typeof LENGTHS].name : "");
const hooksOf = (s: string) => parseJson<Hook[]>(s, []).filter((h) => h?.text);

/** 🗓 Hafta — haftalik avtopilot rejasi, bitta tugma bilan tasdiq */
async function weekTab({ brand }: { brand: ZavodBrand }) {
  const s = await getSetting(brand.id);
  const ws = nextMonday(tashkentNow().date);
  const weeks = await db.cfWeek.findMany({ where: { brandId: brand.id, status: { in: ["draft", "approved"] } }, orderBy: [{ weekStart: "desc" }, { id: "desc" }], take: 4 });
  const cur = weeks.find((w) => w.status === "draft") ?? weeks[0] ?? null;
  const data = cur ? await weekIdeas(cur.id) : null;
  const series = await db.cfSeries.findMany({ where: { brandId: brand.id } });
  const bankN = await db.cfIdea.count({ where: { brandId: brand.id, status: "bank" } });
  const ids = data ? parseJson<number[]>(data.week.ideaIds, []) : [];
  const mix = data ? (["short", "medium", "long"] as const).map((k) => data.ideas.filter((i) => i.format === "reels" && i.length === k).length) : [];
  return (
    <div className="grid" data-testid="hafta-tab">
      <div className="card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <h3 style={{ margin: 0 }}>🗓 Haftalik avtopilot</h3>
            <p className="muted small" style={{ margin: "6px 0 0" }}>
              {s.autopilot ? "Yoqilgan: har yakshanba 10:00 da keyingi hafta uchun 7 ta g'oya tanlanadi." : "Avtopilot o'chiq (Sozlama tabida yoqiladi) — rejani qo'lda tuzishingiz mumkin."} Bankda {bankN} ta g&apos;oya.
            </p>
          </div>
          {(!cur || cur.status === "approved") && <ActBtn act="build" args={[brand.id]} label={cur ? "Keyingi haftani tuzish" : "Rejani hozir tuzish"} testid="week-build" />}
        </div>
      </div>
      {!data ? (
        <div className="card muted" data-testid="week-empty">Hali reja yo&apos;q. Yakshanba 10:00 da o&apos;zi tuziladi yoki hozir tuzing ({ws} haftasi uchun).</div>
      ) : (
        <div className="card" data-testid="week-card">
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
            <div>
              <b>{data.week.weekStart} haftasi</b>{" "}
              <span className={`badge ${data.week.status === "approved" ? "ok" : "warn"}`} data-testid="week-status">{data.week.status === "approved" ? "Tasdiqlangan — ishlab chiqarishda" : "Tasdig'ingizni kutmoqda"}</span>
              <div className="muted small" style={{ marginTop: 4 }}>{new Set(data.ideas.map((i) => i.seriesId ?? i.rubric ?? i.format)).size} xil seriya · reels qisqa {mix[0]} / o&apos;rta {mix[1]} / uzun {mix[2]}</div>
            </div>
            {data.week.status === "draft" && (
              <div className="row">
                <ActBtn act="approve" args={[data.week.id]} label="✅ Haftani tasdiqlash" testid="week-approve" />
                <ActBtn act="build" args={[brand.id]} label="♻️ Qayta tuzish" kind="ghost" testid="week-rebuild" />
                <ActBtn act="reject" args={[data.week.id]} label="Bekor qilish" kind="ghost" confirm="Reja bekor qilinsinmi? G'oyalar bankda qoladi." testid="week-reject" />
              </div>
            )}
          </div>
          <div className="grid" style={{ gap: 8 }}>
            {data.ideas.map((i) => {
              const n = ids.indexOf(i.id);
              const day = dayOf(data.week.weekStart, n);
              const ser = series.find((x) => x.id === i.seriesId);
              return (
                <div key={i.id} className="card" style={{ padding: 12 }} data-testid="week-row">
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="small muted">{n + 1}. {dayName(day)} · {day}</div>
                      <b>{i.star ? "★ " : ""}{i.topic}</b>
                      <div className="row small" style={{ gap: 4, marginTop: 4 }}>
                        <span className="pill">{FORMAT[i.format] ?? i.format}</span>
                        {i.length && <span className="pill">{len(i.length)}</span>}
                        <span className="pill">{FUNNEL[i.funnel] ?? i.funnel}</span>
                        {ser && <span className="pill">{ser.name}</span>}
                        {i.status !== "bank" && <span className="badge ok">ishlab chiqarishda</span>}
                      </div>
                    </div>
                    {data.week.status === "draft" && <ActBtn act="swap" args={[data.week.id, n]} label="🔁 Almashtirish" kind="ghost" sm testid="week-swap" />}
                  </div>
                  <div style={{ marginTop: 8 }}>
                    {data.week.status === "draft" && i.status === "bank" && hooksOf(i.hooksJson).length > 1
                      ? <HookPick ideaId={i.id} hooks={hooksOf(i.hooksJson)} value={i.hookKey} />
                      : <span className="small">🪝 <i>{i.hookText || "—"}</i></span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/** 🏭 Ishlab chiqarish — ko'prik, tanqidchi sikli holati, tanlangan g'oyalar */
async function produceTab({ brand }: { brand: ZavodBrand }) {
  await syncBrand(brand.id); // holatni zanjir bilan moslash (ichki jadval ham har daqiqa qiladi)
  const ideas = await db.cfIdea.findMany({ where: { brandId: brand.id, status: { in: ["production", "done"] } }, orderBy: { updatedAt: "desc" }, take: 40 });
  const items = await db.contentItem.findMany({ where: { id: { in: ideas.map((i) => i.itemId!).filter(Boolean) } }, select: { id: true, title: true, status: true, plannedDate: true } });
  const active = ideas.filter((i) => i.status === "production");
  const doneList = ideas.filter((i) => i.status === "done").slice(0, 8);
  const picks = await db.cfIdea.findMany({ where: { brandId: brand.id, status: "bank", OR: [{ star: true }, { hookKey: { not: null } }, { source: { not: "agent" } }] }, orderBy: [{ star: "desc" }, { id: "asc" }], take: 12 });
  const needYou = active.filter((i) => ["await_script", "await_final", "human"].includes(readCritic(i.criticJson).state)).length;
  return (
    <div className="grid" data-testid="ishlab-tab">
      <div className="kpis">
        <div className="card"><div className="muted small">Ishlab chiqarishda</div><b style={{ fontSize: 24 }} data-testid="kpi-active">{active.length}</b></div>
        <div className="card"><div className="muted small">Sizni kutmoqda</div><b style={{ fontSize: 24 }} data-testid="kpi-need">{needYou}</b></div>
        <div className="card"><div className="muted small">Tasdiqlangan</div><b style={{ fontSize: 24 }}>{ideas.filter((i) => i.status === "done").length}</b></div>
      </div>
      <div className="card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>Ishlab chiqarishda</h3>
          <ActBtn act="sync" args={[brand.id]} label="Yangilash" kind="ghost" sm testid="ishlab-sync" />
        </div>
        <p className="muted small">Har ssenariy va tayyor kontentni avval tanqidchi tekshiradi; kerak bo&apos;lsa o&apos;zi 2 martagacha tuzattiradi. Siz faqat tayyorini tasdiqlaysiz.</p>
        {active.length === 0 ? <p className="muted" data-testid="ishlab-empty">Hozir hech narsa ishlab chiqarilmayapti. Pastdagi tanlangan g&apos;oyani yoki haftalik rejani boshlang.</p> : (
          <div className="grid" style={{ gap: 8 }}>
            {active.map((i) => {
              const c = readCritic(i.criticJson);
              const it = items.find((x) => x.id === i.itemId);
              const [lbl, tone] = STATE_LABEL[c.state];
              const sc = c.final.score ?? c.script.score;
              return (
                <div key={i.id} className="card" style={{ padding: 12 }} data-testid="ishlab-row" data-idea={i.id} data-state={c.state}>
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <b>{it?.title ?? i.topic}</b>
                      <div className="row small" style={{ gap: 4, marginTop: 4 }}>
                        <span className="pill">{FORMAT[i.format] ?? i.format}</span>
                        {i.length && <span className="pill">{len(i.length)}</span>}
                        {it?.plannedDate && <span className="pill">📅 {it.plannedDate}</span>}
                        {sc != null && <span className="pill" data-testid="critic-score">Tanqidchi {sc}/100</span>}
                        {i.fixes > 0 && <span className="pill">tuzatish: {i.fixes}</span>}
                      </div>
                    </div>
                    <span className={`badge ${tone}`} data-testid="ishlab-state">{lbl}</span>
                  </div>
                  {(c.state === "human" || c.state === "fixing") && (c.script.fixes?.length || c.final.fixes?.length) ? (
                    <ul className="small" style={{ margin: "8px 0 0", paddingLeft: 18 }}>
                      {(c.state === "human" && c.final.last ? c.final.fixes : c.script.last && !c.final.last ? c.script.fixes : c.final.fixes ?? c.script.fixes)?.slice(0, 4).map((f, k) => <li key={k}>{f}</li>)}
                    </ul>
                  ) : null}
                  <div className="row" style={{ marginTop: 8 }}>
                    {it && <Link className="btn sm" href={`/kontent/${it.id}`} data-testid="ishlab-open">{c.state === "await_script" ? "Ssenariyni ko'rish va tasdiqlash" : c.state === "await_final" ? "Ko'rish va tasdiqlash" : "Ochish"}</Link>}
                    {c.state === "human" && <ActBtn act="retry" args={[i.id]} label="Yana bir tuzatish" kind="ghost" sm testid="critic-retry" />}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Tanlangan g&apos;oyalar</h3>
        <p className="muted small">★ belgilangan yoki o&apos;zingiz qo&apos;shgan g&apos;oyalar. Hookni tanlang va ishlab chiqarishga bering — ssenariy yozilgach tasdig&apos;ingizga keladi.</p>
        {picks.length === 0 ? <p className="muted" data-testid="picks-empty">Hozircha tanlangan g&apos;oya yo&apos;q — g&apos;oyalar bankida ★ bosing.</p> : (
          <div className="grid" style={{ gap: 8 }}>
            {picks.map((i) => (
              <div key={i.id} className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--line)", paddingTop: 8 }} data-testid="pick-row" data-idea={i.id}>
                <div style={{ minWidth: 0, flex: 1 }}><b>{i.star ? "★ " : ""}{i.topic}</b> <span className="muted small">· {FORMAT[i.format] ?? i.format}{i.length ? ` · ${len(i.length)}` : ""}</span></div>
                <HookPick ideaId={i.id} hooks={hooksOf(i.hooksJson)} value={i.hookKey} produce />
              </div>
            ))}
          </div>
        )}
      </div>
      {doneList.length > 0 && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Tasdiqlangan</h3>
          {doneList.map((i) => <div key={i.id} className="row small" style={{ justifyContent: "space-between" }}><span>{i.topic}</span>{i.itemId && <Link href={`/kontent/${i.itemId}`}>ochish</Link>}</div>)}
        </div>
      )}
    </div>
  );
}

export const tabs: ZavodTab[] = [
  { key: "hafta", label: "📅 Haftalik avtopilot", order: 40, render: weekTab },
  { key: "ishlab", label: "🏭 Ishlab chiqarish", order: 45, render: produceTab },
];
