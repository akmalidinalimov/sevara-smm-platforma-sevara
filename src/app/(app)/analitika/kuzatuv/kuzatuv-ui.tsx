"use client";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Ico } from "@/app/(app)/studio/icons";
import { nf, type KzDerived } from "@/lib/kuzatuv";
import type { KzReportData } from "@/lib/kuzatuv-data";
import { kzAdd, kzAddVideo, kzAnalyze, kzManual, kzPaste, kzRemove, kzRemoveVideo, kzReportRun, kzRuns } from "@/app/kuzatuv-actions";

type Run = { purpose: string; handle: string; stage: string | null };
type Stats = { accounts: number; scanned: number; posts: number; bestX: number; bestViews: number; top: (KzDerived["posts"][number] & { handle: string })[] };
type Bar = { handle: string; avg: number | null; followers: number | null; topX: number | null; pct: number };
type P = { brandId: number; brandSlug: string; accs: KzDerived[]; report: KzReportData | null; stats: Stats; bars: Bar[]; runs: Run[]; fails: { purpose: string; handle: string; error: string }[] };

const LANG: Record<string, string> = { UZ: "O‘zbekcha", RU: "Ruscha", EN: "Inglizcha" };
const hue = (h: string) => { let x = 0; for (const c of h) x = (x * 31 + c.charCodeAt(0)) % 360; return x; };
const dmy = (d: string | null) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : "—");
const fmt = (n: number | null | undefined) => (n === null || n === undefined ? "—" : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " "));

function Av({ h, big }: { h: string; big?: boolean }) {
  const x = hue(h);
  return <span className={`kz-av ${big ? "big" : ""}`} aria-hidden="true" style={{ background: `linear-gradient(135deg,hsl(${x} 42% 52%),hsl(${(x + 40) % 360} 48% 38%))` }}>{(h.replace(/[^a-z0-9]/gi, "")[0] || "?").toUpperCase()}</span>;
}

function Modal({ open, onClose, title, children, testid, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; testid: string; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`kz-dlg ${wide ? "wide" : ""}`} onClose={() => { if (open) onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }} data-testid={testid} aria-labelledby={`${testid}-h`}>
      {open && <div className="kz-dlg-in">
        <div className="kz-dlg-h"><h3 id={`${testid}-h`}>{title}</h3><button type="button" className="kz-x" onClick={onClose} aria-label="Yopish"><Ico n="x" s="s" /></button></div>
        {children}
      </div>}
    </dialog>
  );
}

export default function KuzatuvUI(p: P) {
  const router = useRouter();
  const [runs, setRuns] = useState<Run[]>(p.runs);
  const [open, setOpen] = useState<string | null>(null); // "add" | "report" | "@handle"
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [pending, start] = useTransition();
  const prev = useRef(p.runs.length);

  const [seen, setSeen] = useState(p.runs);
  if (seen !== p.runs) { setSeen(p.runs); setRuns(p.runs); } // server yangilanganda (router.refresh)
  useEffect(() => {
    if (!runs.length) return;
    const t = setInterval(async () => {
      const r = await kzRuns(p.brandId).catch(() => null);
      if (!r) return;
      setRuns(r);
      if (r.length < prev.current) router.refresh();
      prev.current = r.length;
    }, 2000);
    return () => clearInterval(t);
  }, [runs.length, p.brandId, router]);

  const busy = (purpose: string, h?: string) => runs.some((r) => r.purpose === purpose && (h === undefined || r.handle === h));
  const act = (f: () => Promise<{ ok?: boolean; error?: string; msg?: string; handle?: string }>, after?: (r: { handle?: string }) => void) => start(async () => {
    const r = await f();
    setMsg(r.error ? { t: r.error, bad: true } : { t: r.msg ?? "Tayyor" });
    if (!r.error) {
      after?.(r);
      const rr = await kzRuns(p.brandId).catch(() => null);
      if (rr) { setRuns(rr); prev.current = rr.length; }
      router.refresh();
    }
  });
  const acc = open?.startsWith("@") ? p.accs.find((a) => a.handle === open.slice(1)) ?? null : null;

  return (
    <section className="kz-rv" aria-labelledby="kz-rv-h">
      <div className="kz-head">
        <h2 id="kz-rv-h">Kuzatuv akkauntlari</h2>
        <button type="button" className="btn ghost sm" onClick={() => setOpen("report")} data-testid="kz-report-open"><Ico n="chart" s="xs" />Hisobot</button>
      </div>
      <p className="kz-note">Raqobatchi va namuna akkauntlarning eng ko&apos;p ko&apos;rilgan videolari: mavzu, format, raqamlar. Ma&apos;lumotni o&apos;zingiz kiritasiz — qo&apos;lda, matn bilan yoki skrinshot yuklab (Claude o&apos;qiydi). Bosing — batafsil.</p>
      <div role="status" aria-live="polite" className={`kz-msg ${msg?.bad ? "bad" : ""}`} data-testid="kz-msg">{msg?.t ?? ""}</div>
      {runs.length > 0 && <p className="kz-run" data-testid="kz-running"><span className="kz-dots" aria-hidden="true"><i /><i /><i /></span>
        {runs.map((r) => `${r.purpose === "cf-kz-scan" ? "Skrinshot o'qilmoqda" : r.purpose === "cf-kz-analyze" ? "Tahlil" : "Hisobot yozilmoqda"}${r.handle ? ` (@${r.handle})` : ""}`).join(" · ")}</p>}
      {p.fails.map((f, k) => <p key={k} className="kz-msg bad" data-testid="kz-fail">{f.purpose === "cf-kz-scan" ? "Skrinshot o'qilmadi" : f.purpose === "cf-kz-analyze" ? "Tahlil xato berdi" : "Hisobot xato berdi"}{f.handle ? ` (@${f.handle})` : ""}: {f.error}</p>)}

      {p.report?.summary && (
        <button type="button" className="kz-teaser" onClick={() => setOpen("report")} data-testid="kz-teaser">
          <span className="ic"><Ico n="chart" /></span>
          <span><b>Hisobot bilan tanishish</b><small>{p.report.summary.length > 120 ? p.report.summary.slice(0, 118) + "…" : p.report.summary}</small></span>
        </button>
      )}

      <div className="kz-grid" data-testid="kz-grid">
        <button type="button" className="kz-c kz-add" onClick={() => setOpen("add")} data-testid="kz-add-open" aria-label="Akkaunt qo'shish">
          <span className="kz-av plus" aria-hidden="true"><Ico n="plus" /></span><b>Qo&apos;shish</b><small>@akkaunt yoki havola</small>
        </button>
        {p.accs.map((a) => {
          const bar = p.bars.find((b) => b.handle === a.handle);
          return (
            <button type="button" key={a.handle} className="kz-c" onClick={() => setOpen("@" + a.handle)} data-testid="kz-card" data-handle={a.handle}>
              <Av h={a.handle} />
              <b className="h">@{a.handle}</b>
              <small>{a.name || " "}</small>
              <span className="kz-c-n"><b>{nf(a.avg)}</b><small>o&apos;rtacha ko&apos;rish</small></span>
              <span className="kz-meter" aria-hidden="true"><i style={{ width: `${bar?.pct ?? 0}%` }} /></span>
              <span className="kz-c-f">
                <span>{a.followers !== null ? `${nf(a.followers)} obunachi` : "obunachi —"}</span>
                <span>{a.postsTotal !== null ? `${nf(a.postsTotal)} post` : ""}</span>
              </span>
              <span className="kz-chips">
                {a.status !== "tayyor" ? <span className="y">ma&apos;lumot kutilmoqda</span> : a.stale ? <span className="y">{a.ageDays !== null ? `${a.ageDays} kun oldin` : "eski"}</span> : <span className="g">{dmy(a.scannedAt)}</span>}
                {a.lang && <span>{LANG[a.lang] ?? a.lang}</span>}
                {a.analysis && <span className="g">tahlil bor</span>}
                {busy("cf-kz-scan", a.handle) && <span className="y">o&apos;qilmoqda…</span>}
              </span>
            </button>
          );
        })}
      </div>
      {p.accs.length === 0 && <p className="kz-note" data-testid="kz-empty">Hali kuzatuv akkaunti yo&apos;q. «Qo&apos;shish» ni bosing va raqobatchi yoki o&apos;zingizga yoqqan akkaunt nomini yozing. Ro&apos;yxat Kontent zavodi tahlilchisi bilan bir xil — u ham shu akkauntlarni o&apos;rganadi.</p>}

      <Modal open={open === "add"} onClose={() => setOpen(null)} title="Akkaunt qo'shish" testid="kz-add">
        <AddForm pending={pending} onSave={(h, n) => act(() => kzAdd(p.brandId, h, n), (r) => setOpen(r.handle ? "@" + r.handle : null))} />
      </Modal>

      <Modal open={!!acc} onClose={() => setOpen(null)} title={acc ? `@${acc.handle}` : ""} testid="kz-acc" wide>
        {acc && <AccountView a={acc} brandId={p.brandId} pending={pending} act={act} busy={busy} setMsg={setMsg} onRemoved={() => setOpen(null)} refresh={async () => { const rr = await kzRuns(p.brandId).catch(() => null); if (rr) { setRuns(rr); prev.current = rr.length; } router.refresh(); }} />}
      </Modal>

      <Modal open={open === "report"} onClose={() => setOpen(null)} title="Raqobatchi hisoboti" testid="kz-rep" wide>
        <ReportView p={p} open={(h) => setOpen("@" + h)} running={busy("cf-kz-report")} pending={pending} refresh={() => act(() => kzReportRun(p.brandId))} />
      </Modal>
    </section>
  );
}

function AddForm({ onSave, pending }: { onSave: (h: string, n: string) => void; pending: boolean }) {
  const [h, setH] = useState(""); const [n, setN] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSave(h, n); }} className="kz-form">
      <p className="muted small">Tahlil qilinadigan Instagram akkaunt: nomi yoki havolasi. Ro&apos;yxat Kontent zavodi tahlilchisi bilan umumiy.</p>
      <label htmlFor="kz-h">Instagram akkaunt</label>
      <input id="kz-h" className="input" value={h} onChange={(e) => setH(e.target.value)} placeholder="@profil_nomi yoki instagram.com/profil_nomi" autoCapitalize="off" autoComplete="off" inputMode="url" autoFocus data-testid="kz-add-handle" />
      <label htmlFor="kz-n">Nega kuzatamiz (ixtiyoriy)</label>
      <input id="kz-n" className="input" value={n} onChange={(e) => setN(e.target.value)} placeholder="Masalan: eng yaqin raqobatchi" data-testid="kz-add-note" />
      <button className="btn" disabled={pending || !h.trim()} data-testid="kz-add-save"><Ico n="plus" s="s" />Qo&apos;shish</button>
    </form>
  );
}

type ActFn = (f: () => Promise<{ ok?: boolean; error?: string; msg?: string; handle?: string }>, after?: (r: { handle?: string }) => void) => void;
function AccountView({ a, brandId, pending, act, busy, setMsg, onRemoved, refresh }: { a: KzDerived; brandId: number; pending: boolean; act: ActFn; busy: (p: string, h?: string) => boolean; setMsg: (m: { t: string; bad?: boolean }) => void; onRemoved: () => void; refresh: () => Promise<void> }) {
  const [tab, setTab] = useState<"manual" | "paste" | "shots">(a.status === "tayyor" ? "paste" : "manual");
  const [confirmDel, setConfirmDel] = useState(false);
  const an = a.analysis;
  const scanning = busy("cf-kz-scan", a.handle), analyzing = busy("cf-kz-analyze", a.handle);
  return (
    <div className="kz-acc">
      <div className="kz-acc-top">
        <Av h={a.handle} big />
        <div>
          <b className="nm">{a.name || "@" + a.handle}</b>
          <small className="muted">{[LANG[a.lang], a.note].filter(Boolean).join(" · ")}</small>
          <a className="kz-lnk" href={`https://www.instagram.com/${a.handle}/`} target="_blank" rel="noopener noreferrer">Instagramda ochish</a>
        </div>
      </div>
      <div className="kz-ms" data-testid="kz-acc-metrics">
        <div><b data-k="avg">{nf(a.avg)}</b><span>o&apos;rtacha ko&apos;rish</span></div>
        <div><b data-k="followers">{nf(a.followers)}</b><span>obunachi</span></div>
        <div><b data-k="posts">{nf(a.postsTotal)}</b><span>post</span></div>
        <div><b data-k="date">{dmy(a.scannedAt)}</b><span>oxirgi ma&apos;lumot</span></div>
      </div>

      {an && <div className="kz-an" data-testid="kz-analysis"><h4>Tahlil natijasi</h4><p>{an.summary}</p>
        {an.formats.length > 0 && <p><b>Formatlar:</b> {an.formats.join(", ")}</p>}
        {an.topics.length > 0 && <p><b>Mavzular:</b> {an.topics.join(", ")}</p>}
        {an.structure && <p><b>Tuzilma:</b> {an.structure}</p>}
        {an.take.length > 0 && <><b>Biz uchun g&apos;oyalar</b><ul>{an.take.map((t, k) => <li key={k}>{t}</li>)}</ul></>}
      </div>}

      <h4 className="kz-sub">Eng ko&apos;p ko&apos;rilgan videolar</h4>
      {a.posts.length ? <div data-testid="kz-videos">{a.posts.slice(0, 8).map((v, k) => (
        <div className="kz-v" key={k} data-testid="kz-video">
          <div className="n"><b>{nf(v.views)}</b><span>{v.x ? `${v.x}x` : "ko‘rish"}</span></div>
          <div className="t">
            <b>{v.title || "Mavzu yozilmagan"}</b>
            <small>{[v.likes !== null ? `${fmt(v.likes)} like` : "", v.comments !== null ? `${fmt(v.comments)} izoh` : "", v.format, v.why].filter(Boolean).join(" · ")}</small>
            {v.url && <a className="kz-lnk" href={v.url} target="_blank" rel="noopener noreferrer">Videoni ko&apos;rish</a>}
          </div>
          <button type="button" className="kz-x sm" aria-label={`Videoni olib tashlash: ${v.title || v.url}`} disabled={pending} onClick={() => act(() => kzRemoveVideo(brandId, a.handle, { url: v.url, title: v.title }))}><Ico n="x" s="xs" /></button>
        </div>))}</div>
        : <p className="kz-note" data-testid="kz-videos-empty">Hali video kiritilmagan. Pastdan qo&apos;lda yozing, matnni qo&apos;ying yoki skrinshot yuklang — Claude raqamlarni o&apos;qiydi.</p>}

      <div className="kz-actions">
        {a.posts.length > 0 && <button type="button" className="btn" disabled={pending || analyzing} onClick={() => act(() => kzAnalyze(brandId, a.handle))} data-testid="kz-analyze"><Ico n="spark" s="s" />{analyzing ? "Tahlil qilinmoqda…" : an ? "Qayta tahlil" : "Tahlil qilish"}</button>}
        {!confirmDel ? <button type="button" className="btn ghost kz-del" onClick={() => setConfirmDel(true)} data-testid="kz-remove"><Ico n="x" s="s" />O&apos;chirish</button>
          : <span className="kz-confirm">@{a.handle} ro&apos;yxatdan va tahlilchidan o&apos;chirilsinmi?
            <button type="button" className="btn bad sm" disabled={pending} onClick={() => act(() => kzRemove(brandId, a.handle), onRemoved)} data-testid="kz-remove-yes">Ha, o&apos;chirish</button>
            <button type="button" className="btn ghost sm" onClick={() => setConfirmDel(false)}>Bekor</button></span>}
      </div>

      <h4 className="kz-sub">Ma&apos;lumot kiritish</h4>
      <div className="kz-seg" role="tablist" aria-label="Ma'lumot kiritish usuli">
        {([["manual", "Qo'lda"], ["paste", "Matn yoki JSON"], ["shots", "Skrinshot"]] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)} data-testid={`kz-tab-${k}`}>{l}</button>
        ))}
      </div>
      {tab === "manual" && <ManualForms a={a} brandId={brandId} pending={pending} act={act} />}
      {tab === "paste" && <PasteForm a={a} brandId={brandId} pending={pending} act={act} />}
      {tab === "shots" && <ShotsForm a={a} brandId={brandId} scanning={scanning} setMsg={setMsg} refresh={refresh} />}
    </div>
  );
}

function ManualForms({ a, brandId, pending, act }: { a: KzDerived; brandId: number; pending: boolean; act: ActFn }) {
  const [f, setF] = useState({ name: a.name, followers: a.followers?.toString() ?? "", postsTotal: a.postsTotal?.toString() ?? "", avgViews: a.avgViews?.toString() ?? "", lang: a.lang, note: a.note });
  const [v, setV] = useState({ title: "", url: "", views: "", likes: "", comments: "", format: "" });
  const field = (k: keyof typeof f, l: string, ph = "") => <label>{l}<input className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} placeholder={ph} data-testid={`kz-m-${k}`} /></label>;
  const vf = (k: keyof typeof v, l: string, ph = "") => <label>{l}<input className="input" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} placeholder={ph} data-testid={`kz-v-${k}`} /></label>;
  return (
    <>
      <form className="kz-form two" onSubmit={(e) => { e.preventDefault(); act(() => kzManual(brandId, a.handle, f)); }} data-testid="kz-manual">
        {field("name", "Nomi", "Profildagi ism")}
        {field("followers", "Obunachi", "12.5K yoki 12 500")}
        {field("postsTotal", "Postlar soni", "312")}
        {field("avgViews", "O'rtacha ko'rish", "videolar bo'lsa — o'zi hisoblanadi")}
        <label>Til<select className="input" value={f.lang} onChange={(e) => setF({ ...f, lang: e.target.value })} data-testid="kz-m-lang">
          <option value="">—</option><option value="UZ">O‘zbekcha</option><option value="RU">Ruscha</option><option value="EN">Inglizcha</option></select></label>
        {field("note", "Nega kuzatamiz", "ixtiyoriy")}
        <button className="btn" disabled={pending} data-testid="kz-m-save">Saqlash</button>
      </form>
      <form className="kz-form two" onSubmit={(e) => { e.preventDefault(); act(() => kzAddVideo(brandId, a.handle, v), () => setV({ title: "", url: "", views: "", likes: "", comments: "", format: "" })); }} data-testid="kz-video-form">
        <b className="kz-form-t">Video qo&apos;shish</b>
        {vf("title", "Mavzu / sarlavha", "Masalan: 3 ta xato")}
        {vf("url", "Havola", "https://www.instagram.com/reel/…")}
        {vf("views", "Ko'rish", "125K")}
        {vf("likes", "Like", "4.1K")}
        {vf("comments", "Izoh", "210")}
        {vf("format", "Format", "reels, karusel…")}
        <button className="btn ghost" disabled={pending} data-testid="kz-v-save"><Ico n="plus" s="s" />Videoni qo&apos;shish</button>
      </form>
    </>
  );
}

function PasteForm({ a, brandId, pending, act }: { a: KzDerived; brandId: number; pending: boolean; act: ActFn }) {
  const [t, setT] = useState("");
  return (
    <form className="kz-form" onSubmit={(e) => { e.preventDefault(); act(() => kzPaste(brandId, a.handle, t), () => setT("")); }}>
      <label htmlFor="kz-paste">Matn yoki JSON</label>
      <textarea id="kz-paste" className="input" rows={6} value={t} onChange={(e) => setT(e.target.value)} data-testid="kz-paste"
        placeholder={"48.2K followers · 312 posts\nhttps://www.instagram.com/reel/… 125K views 4.1K likes — 3 ta xato\nErtalabki odat 64K views"} />
      <p className="muted small">Har qatorda bitta video: havola, ko&apos;rishlar (120K views, 1,2 mln ko&apos;rish), like va izoh, qolgani — sarlavha. JSON ham bo&apos;ladi: {"{"}&quot;followers&quot;, &quot;videos&quot;: [{"{"}&quot;url&quot;, &quot;title&quot;, &quot;views&quot;, &quot;likes&quot;{"}"}]{"}"}.</p>
      <button className="btn" disabled={pending || !t.trim()} data-testid="kz-paste-save">Saqlash</button>
    </form>
  );
}

function ShotsForm({ a, brandId, scanning, setMsg, refresh }: { a: KzDerived; brandId: number; scanning: boolean; setMsg: (m: { t: string; bad?: boolean }) => void; refresh: () => Promise<void> }) {
  const [files, setFiles] = useState<File[]>([]);
  const [up, setUp] = useState(false);
  const send = async () => {
    setUp(true);
    const fd = new FormData();
    fd.set("brandId", String(brandId)); fd.set("handle", a.handle);
    files.forEach((f) => fd.append("shot", f));
    try {
      const r = await fetch("/api/kuzatuv/screens", { method: "POST", body: fd });
      const j = (await r.json().catch(() => ({}))) as { error?: string; count?: number };
      if (!r.ok || j.error) setMsg({ t: j.error ?? "Yuklanmadi", bad: true });
      else { setMsg({ t: `${j.count} ta skrinshot yuklandi — Claude o'qimoqda (1–2 daqiqa)` }); setFiles([]); await refresh(); }
    } catch { setMsg({ t: "Yuklanmadi — internet aloqasini tekshiring", bad: true }); }
    setUp(false);
  };
  return (
    <div className="kz-form">
      <p className="muted small">Profil, Reels to&apos;ri yoki bitta video skrinshotini yuklang (1–6 ta, PNG/JPG/WEBP). Claude ko&apos;rinib turgan raqamlarni o&apos;qiydi — taxmin qilmaydi.</p>
      <label className="kz-drop" htmlFor="kz-shots">
        <Ico n="upload" />
        <span>{files.length ? files.map((f) => f.name).join(", ") : "Skrinshot tanlash"}</span>
      </label>
      <input id="kz-shots" type="file" accept="image/png,image/jpeg,image/webp" multiple className="kz-file" onChange={(e) => setFiles([...(e.target.files ?? [])].slice(0, 6))} data-testid="kz-shots" />
      <button type="button" className="btn" disabled={!files.length || up || scanning} onClick={send} data-testid="kz-shots-send"><Ico n="spark" s="s" />{scanning ? "O'qilmoqda…" : up ? "Yuklanmoqda…" : "Claude o'qisin"}</button>
    </div>
  );
}

function ReportView({ p, open, running, pending, refresh }: { p: P; open: (h: string) => void; running: boolean; pending: boolean; refresh: () => void }) {
  const R = p.report, st = p.stats;
  const hasData = p.accs.some((a) => a.status === "tayyor");
  return (
    <div className="kz-rep">
      <p className="muted small">{R ? `Yangilangan: ${dmy(R.at)} · ` : ""}kuzatuv akkauntlarining kiritilgan ma&apos;lumotlari asosida</p>
      <div className="kz-ms four" data-testid="kz-rep-stats">
        <div><b>{st.scanned}/{st.accounts}</b><span>akkauntda ma&apos;lumot bor</span></div>
        <div><b>{st.posts}</b><span>video o&apos;rganildi</span></div>
        <div><b>{st.bestX ? `${st.bestX}x` : "—"}</b><span>eng kuchli natija</span></div>
        <div><b>{nf(st.bestViews || null)}</b><span>eng ko&apos;p ko&apos;rish</span></div>
      </div>
      {R ? <div className="kz-sum" data-testid="kz-rep-summary"><h4>Umumiy xulosa</h4><p>{R.summary}</p></div>
        : <p className="kz-note" data-testid="kz-rep-empty">{hasData ? "Hisobot hali yozilmagan. Pastdagi tugma bilan Claude yozadi." : "Hali ma'lumot yo'q. Avval akkauntlarga obunachi va videolarni kiriting — keyin Claude hisobot yozadi."}</p>}

      {R && R.working.length > 0 && <><h4 className="kz-sub">Nima ishlayapti</h4><ol className="kz-work" data-testid="kz-rep-working">{R.working.map((w, k) => (
        <li key={k}><b>{w.title}</b><p>{w.text}</p>{w.accounts.length > 0 && <span className="kz-chips">{w.accounts.map((h) => <button type="button" key={h} onClick={() => open(h)}>@{h}</button>)}</span>}</li>))}</ol></>}

      {R && (R.topics.length > 0 || R.formats.length > 0) && <div className="kz-tf" data-testid="kz-rep-tf">
        {R.topics.length > 0 && <div><h4 className="kz-sub">Mavzular</h4><span className="kz-tags">{R.topics.map((t) => <span key={t}>{t}</span>)}</span></div>}
        {R.formats.length > 0 && <div><h4 className="kz-sub">Formatlar</h4><span className="kz-tags">{R.formats.map((t) => <span key={t}>{t}</span>)}</span></div>}
      </div>}

      {st.top.length > 0 && <><h4 className="kz-sub">Eng kuchli videolar</h4><div data-testid="kz-rep-top">{st.top.map((v, k) => (
        <div className="kz-v" key={k}><div className="n"><b>{nf(v.views)}</b><span>{v.x ? `${v.x}x` : "ko‘rish"}</span></div>
          <div className="t"><b>{v.title || "@" + v.handle}</b><small>@{v.handle}{v.likes !== null ? ` · ${fmt(v.likes)} like` : ""}</small>{v.url && <a className="kz-lnk" href={v.url} target="_blank" rel="noopener noreferrer">Videoni ko&apos;rish</a>}</div></div>))}</div></>}

      {R && R.recs.length > 0 && <><h4 className="kz-sub">Bizga tavsiyalar</h4><div className="kz-recs" data-testid="kz-rep-recs">{R.recs.map((r, k) => (
        <div key={k}><Ico n="check" s="s" /><span><b>{r.title}</b><small>{r.text}</small></span></div>))}</div></>}

      {p.bars.length > 0 && <><h4 className="kz-sub">Akkauntlar bo&apos;yicha taqqoslash</h4><div className="kz-cmp" data-testid="kz-rep-compare">{p.bars.map((b) => (
        <button type="button" key={b.handle} onClick={() => open(b.handle)}><Av h={b.handle} />
          <span className="m"><b>@{b.handle}<small>{b.followers !== null ? ` · ${nf(b.followers)} obunachi` : ""}</small></b><span className="kz-meter"><i style={{ width: `${b.pct}%` }} /></span></span>
          <em>{b.avg !== null ? nf(b.avg) : "—"}{b.topX ? <small> · top {b.topX}x</small> : null}</em></button>))}</div>
        <p className="muted small">Chiziq — o&apos;rtacha ko&apos;rish (eng kuchli akkauntga nisbatan).</p></>}

      <button type="button" className="btn kz-wide" disabled={!hasData || running || pending} onClick={refresh} data-testid="kz-rep-refresh"><Ico n="spark" s="s" />{running ? "Claude yozmoqda…" : "Hisobotni yangilash"}</button>
    </div>
  );
}
