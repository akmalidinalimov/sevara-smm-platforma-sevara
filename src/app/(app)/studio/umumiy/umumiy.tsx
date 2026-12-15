"use client";
/** v2.7-port P7: Umumiy studiya (manba studio.html) — Bosh vidjetlari, Yaratish, Kutubxona, Navbat, Sozlama, varaqlar (forma, natija, uslub, brend-kit) */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  APPS, DECK_COUNTS, DECK_LANGS, DECK_THEME_OPTS, DEF, FITS, FORMATS, JOB_FILTERS, STATUS_LABEL, TOOL_NAME, VMODES, isActive, isUsTool, matchFilter, niceErr, statusOf,
  type Params, type UsSettings, type UsTool,
} from "@/lib/umumiy/core";
import type { UsAsset, UsBrand, UsJob, UsStyleV } from "@/lib/umumiy/view";
import {
  cancelUsJob, createUsJob, deleteUsJob, deleteUsStyle, deleteUsTemplate, resetUsKit, retryUsJob, saveUsKit, saveUsSettings, saveUsTemplate, setStyleMode,
} from "@/app/umumiy-actions";
import { deleteMjAsset } from "@/app/montaj-center-actions";
import { Ico } from "../icons";
import { ModeToggle } from "../controls";
import SegSwitch from "../seg-switch";

type Tpl = { id: number; name: string; type: string; params: Params };
type Props = {
  tab: string; lt: string; classic: boolean; mode: string; first: string;
  brands: UsBrand[]; sel: number | null; jobs: UsJob[]; assets: UsAsset[]; styles: UsStyleV[]; templates: Tpl[]; settings: UsSettings;
  captions: [string, string][]; moods: [string, string][]; fonts: string[]; kb: { templates: number; samples: number };
  initTool: string | null; initJob: number | null;
};
type Sheet = { k: "tool"; tool: UsTool; p: Params; brandId: number; title: string } | { k: "job"; id: number } | { k: "style"; id: number } | { k: "kit"; brandId: number } | null;

const NAV: [string, string, string][] = [["bosh", "home", "Bosh"], ["yaratish", "plus", "Yaratish"], ["kutubxona", "layers", "Kutubxona"], ["navbat", "clock", "Navbat"], ["sozlama", "sliders", "Sozlama"]];
const LIB: [string, string][] = [["uslublar", "Uslublar"], ["yuklamalar", "Yuklamalar"], ["kitlar", "Brend-kitlar"], ["shablonlar", "Shablonlar"]];
const ago = (iso: string) => { const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return m < 60 ? `${m} daq` : m < 1440 ? `${Math.round(m / 60)} soat` : `${Math.round(m / 1440)} kun`; };
const size = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
const media = (p: string | null) => (p ? `/media/${p}` : undefined);

export default function Umumiy(p: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [jf, setJf] = useState("all");
  const [ak, setAk] = useState("all");
  const [ab, setAb] = useState<number | "all">("all");
  const sel = p.brands.find((b) => b.id === p.sel) ?? p.brands[0] ?? null;
  const toolSheet = (tool: UsTool, params: Params = {}, brandId?: number): Sheet => ({ k: "tool", tool, p: { ...DEF[tool](), ...params }, brandId: brandId ?? sel?.id ?? 0, title: "" });
  const [sheet, setSheet] = useState<Sheet>(() => (p.initJob ? { k: "job", id: p.initJob } : isUsTool(p.initTool) ? toolSheet(p.initTool) : null));
  const active = p.jobs.filter((j) => isActive(j.status));

  useEffect(() => {
    if (!active.length) return;
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [active.length, router]);

  const act = (f: () => Promise<{ error?: string; ok?: boolean; id?: number }>, after?: (id?: number) => void) => start(async () => {
    setMsg(null);
    const r = await f();
    if (r.error) setMsg(r.error); else { after?.(r.id); router.refresh(); }
  });
  const toolHref = (h: string) => `${h}${h.includes("?") ? "&" : "?"}brand=${sel?.slug ?? ""}`;
  const app = (a: (typeof APPS)[number], wide = false) => {
    const inner = <><span className={`us-ai g-${a.id}`}><Ico n={a.ic} /></span><b>{wide ? a.name : a.short}</b>{wide && <small>{a.desc}</small>}</>;
    return a.tool
      ? <button type="button" key={a.id} className={wide ? "us-tile" : "us-app"} onClick={() => setSheet(toolSheet(a.tool!))} data-testid={`us-app-${a.id}`}>{inner}</button>
      : <Link key={a.id} href={toolHref(a.href!)} className={wide ? "us-tile" : "us-app"} data-testid={`us-app-${a.id}`}>{inner}</Link>;
  };
  const tplRun = (t: Tpl) => isUsTool(t.type) && setSheet(toolSheet(t.type, t.params));
  const tabHref = (k: string) => (k === "bosh" ? "/studio/umumiy" : `/studio/umumiy?tab=${k}`);

  // ---------------- bo'limlar ----------------
  const last = p.jobs.find((j) => j.status === "done" && j.poster);
  const st = p.styles[0];
  const imgs = p.assets.filter((a) => a.thumb).slice(0, 2);
  const doneN = p.jobs.filter((j) => j.status === "done").length;

  const bosh = (
    <div className="us-grid" data-testid="us-bosh">
      <div className="st-w us-span us-hero" data-testid="us-w-video">
        <Link href={toolHref("/studio/videomontaj?tool=auto")} className="us-herorow">
          <span className="us-hic"><Ico n="play" /></span>
          <span><b>Videomontaj</b><small>Video tanlang, savollarga tugma bilan javob bering — qolganini studiya qiladi</small></span>
          <Ico n="right" s="s" />
        </Link>
        <div className="us-steps">{VMODES.map(([k, l]) => <Link key={k} href={toolHref(`/studio/videomontaj?tool=${k}`)} data-testid={`us-vm-${k}`}>{l}</Link>)}</div>
      </div>
      <Link href={tabHref("navbat")} className="st-w" data-testid="us-w-navbat">
        <div className="us-row2"><b>Navbat</b><span className={`st-tag ${active.length ? "k-pub" : ""}`} data-testid="us-w-navbat-n">{active.length ? `${active.length} jarayonda` : "tinch"}</span></div>
        {active.length ? (
          <div className="us-rings">{active.slice(0, 4).map((j) => <div key={j.id} className="us-ring" title={`${j.title} · ${j.brand}`}><i style={{ width: `${Math.max(4, j.progress)}%` }} /><small>{TOOL_NAME[j.tool] ?? j.tool} · {j.brand}</small></div>)}</div>
        ) : (
          <div className="us-qe"><span className="us-big">{doneN}</span><small>{doneN ? "tayyor ish" : "Hali ish yo'q"}</small>
            {p.jobs.length > 0 && <div className="us-dots">{p.jobs.slice(0, 12).map((j) => <i key={j.id} className={j.status === "failed" ? "e" : ""} />)}</div>}</div>
        )}
      </Link>
      <div className="st-w" data-testid="us-w-last">
        {last ? (
          <button type="button" className="us-thumb" onClick={() => setSheet({ k: "job", id: last.id })}>
            <span className="bg" style={{ backgroundImage: `url('${media(last.poster)}')` }} />
            <b>{last.title.slice(0, 40)}</b><small>So&apos;nggi natija · {last.brand} · {ago(last.createdAt)}</small>
          </button>
        ) : <div className="us-empty">Hali tayyor natija yo&apos;q — Yaratish bo&apos;limidan boshlang.</div>}
      </div>
      <div className="st-w us-span" data-testid="us-w-tools">
        <div className="us-row2"><b>Vositalar</b><small>{APPS.length} ta</small></div>
        <div className="us-apps">{APPS.map((a) => app(a))}</div>
      </div>
      <Link href="/studio/umumiy?tab=kutubxona&lt=uslublar" className="st-w" data-testid="us-w-styles">
        <b>Uslublar</b><small>{st ? `${st.name} · ${st.brand}` : "Havola yoki fayldan uslub oling"}</small>
        {st?.card.palette?.length ? <div className="us-sw6">{st.card.palette.slice(0, 6).map((c, i) => <i key={i} style={{ background: c.hex }} />)}</div> : null}
        <small>{p.styles.length} ta saqlangan · o&apos;rganilgan shablon: {p.kb.templates}</small>
      </Link>
      <Link href="/studio/umumiy?tab=kutubxona&lt=yuklamalar" className="st-w" data-testid="us-w-assets">
        <b>Yuklamalar</b><small>{p.assets.length} ta fayl · {p.brands.length} brend</small>
        <div className="us-mini3">{imgs.map((a) => <span key={a.id} style={{ backgroundImage: `url('${media(a.thumb)}')` }} title={a.brand} />)}<span className="up"><Ico n="plus" s="s" /></span></div>
      </Link>
      <div className="st-w" data-testid="us-w-tpl">
        <b>Shablonlar</b>
        {p.templates.length ? p.templates.slice(0, 4).map((t) => <button type="button" key={t.id} className="us-li" onClick={() => tplRun(t)}><Ico n="copy" s="xs" />{t.name}<small>{TOOL_NAME[t.type]}</small></button>)
          : <small>Shablon yo&apos;q. Istalgan vositada sozlab «Shablon sifatida saqlash» ni bosing.</small>}
      </div>
    </div>
  );

  const yaratish = (
    <div data-testid="us-yaratish">
      <div className="us-tiles">{APPS.map((a) => app(a, true))}</div>
      {p.templates.length > 0 && (
        <section className="st-panel"><h3>Shablonlar</h3>
          {p.templates.map((t) => <button type="button" key={t.id} className="us-job" onClick={() => tplRun(t)} data-testid={`us-tplrun-${t.id}`}><span className={`us-th g-${t.type}`}><Ico n="copy" s="s" /></span><span className="b"><b>{t.name}</b><small>{TOOL_NAME[t.type]}</small></span></button>)}
        </section>
      )}
    </div>
  );

  const assetsF = p.assets.filter((a) => (ak === "all" || a.kind === ak) && (ab === "all" || a.brandId === ab));
  const lib = (
    <div data-testid="us-kutubxona">
      <nav className="us-sw" data-testid="us-lib-tabs">{LIB.map(([k, l]) => <Link key={k} href={`/studio/umumiy?tab=kutubxona&lt=${k}`} className={p.lt === k ? "on" : ""} data-testid={`us-lt-${k}`}>{l}</Link>)}</nav>
      {p.lt === "uslublar" && (
        <section className="st-panel" data-testid="us-lib-styles">
          <button type="button" className="st-btn pri" onClick={() => setSheet(toolSheet("style"))} data-testid="us-style-new"><Ico n="spark" s="s" />Yangi uslub olish</button>
          {p.styles.length === 0 ? <div className="us-empty">Uslub yo&apos;q. Havola yozing yoki video/rasm yuklang — uslubini olib saqlayman.</div> : (
            <div className="us-styles">{p.styles.map((s) => (
              <button type="button" key={s.id} className="us-st" onClick={() => setSheet({ k: "style", id: s.id })} data-testid={`us-style-${s.id}`}>
                <span className="im" style={s.sheet ? { backgroundImage: `url('${media(s.sheet)}')` } : undefined} />
                <span className="pal">{(s.card.palette ?? []).slice(0, 6).map((c, i) => <i key={i} style={{ background: c.hex }} />)}</span>
                <span className="b"><b>{s.name}</b> <span className="st-tag">{s.mode === "copy" ? "Nusxa" : "Ilhom"}</span> <span className="st-tag">{s.brand}</span><small>{s.summary}</small></span>
              </button>
            ))}</div>
          )}
        </section>
      )}
      {p.lt === "yuklamalar" && (
        <section className="st-panel" data-testid="us-lib-assets">
          <div className="us-chips">{[["all", "Hammasi"], ["video", "Video"], ["image", "Rasm"], ["audio", "Audio"]].map(([k, l]) => <button type="button" key={k} className={ak === k ? "on" : ""} onClick={() => setAk(k)} data-testid={`us-ak-${k}`}>{l}<em>{p.assets.filter((a) => (k === "all" || a.kind === k) && (ab === "all" || a.brandId === ab)).length}</em></button>)}</div>
          <div className="us-chips">{[["all", "Hamma brend"] as [number | "all", string], ...p.brands.map((b) => [b.id, b.name] as [number, string])].map(([k, l]) => <button type="button" key={String(k)} className={ab === k ? "on" : ""} onClick={() => setAb(k)} data-testid={`us-ab-${k}`}>{l}</button>)}</div>
          <Uploader brands={p.brands} def={sel?.id ?? null} onDone={() => router.refresh()} setMsg={setMsg} testid="us-lib-upload" />
          {assetsF.length === 0 ? <div className="us-empty">Hali fayl yo&apos;q.</div> : (
            <div className="us-ag">{assetsF.map((a) => (
              <div key={a.id} className="us-as" data-testid={`us-asset-${a.id}`} data-kind={a.kind} style={a.thumb ? { backgroundImage: `url('${media(a.thumb)}')` } : undefined}>
                <span className="k">{a.kind === "video" ? `${Math.round(a.durS ?? 0)} s` : a.kind === "image" ? "rasm" : "audio"}</span>
                <span className="br">{a.brand}</span>
                <span className="nm" title={a.name}>{a.name}</span>
                <button type="button" className="x" aria-label="O'chirish" onClick={() => act(() => deleteMjAsset(a.id))} data-testid={`us-asset-del-${a.id}`}>×</button>
              </div>
            ))}</div>
          )}
        </section>
      )}
      {p.lt === "kitlar" && (
        <section className="st-panel" data-testid="us-lib-kits">
          {p.brands.map((b) => (
            <button type="button" key={b.id} className="us-job" onClick={() => setSheet({ k: "kit", brandId: b.id })} data-testid={`us-kit-${b.slug}`}>
              <span className="us-th" style={{ background: b.kit.bg }}><i style={{ background: b.kit.accent }} /><i style={{ background: b.kit.text }} /></span>
              <span className="b"><b>{b.name}</b><small>{b.kit.handle || "—"} · {b.kit.fontHead} / {b.kit.fontBody}{b.custom ? "" : " · Brend profilidan"}</small></span>
            </button>
          ))}
          <p className="us-hint">Brend-kit taqdimot va muqovalarga qo&apos;llanadi. Videomontaj karusel va motion Brendlar sahifasidagi brend-kitni ishlatadi.</p>
        </section>
      )}
      {p.lt === "shablonlar" && (
        <section className="st-panel" data-testid="us-lib-tpl">
          {p.templates.length === 0 ? <div className="us-empty">Shablon yo&apos;q. Istalgan vositada sozlab «Shablon sifatida saqlash» ni bosing.</div>
            : p.templates.map((t) => (
              <div key={t.id} className="us-job" data-testid={`us-tpl-${t.id}`}>
                <span className={`us-th g-${t.type}`}><Ico n="copy" s="s" /></span>
                <span className="b"><b>{t.name}</b><small>{TOOL_NAME[t.type]}</small></span>
                <button type="button" className="st-btn sm pri" onClick={() => tplRun(t)} data-testid={`us-tpl-open-${t.id}`}>Ochish</button>
                <button type="button" className="st-btn sm" onClick={() => act(() => deleteUsTemplate(t.id))} data-testid={`us-tpl-del-${t.id}`} aria-label="O'chirish"><Ico n="x" s="xs" /></button>
              </div>
            ))}
        </section>
      )}
    </div>
  );

  const jobsF = p.jobs.filter((j) => matchFilter(jf, j.status));
  const navbat = (
    <div data-testid="us-navbat">
      <div className="us-chips">{JOB_FILTERS.map(([k, l]) => <button type="button" key={k} className={jf === k ? "on" : ""} onClick={() => setJf(k)} data-testid={`us-jf-${k}`}>{l}</button>)}</div>
      <section className="st-panel">
        {jobsF.length === 0 ? <div className="us-empty">Bo&apos;sh</div> : jobsF.map((j) => <JobRow key={`${j.tool}-${j.id}`} j={j} open={() => setSheet({ k: "job", id: j.id })} />)}
      </section>
    </div>
  );

  const [set, setSet] = useState(p.settings);
  const sozlama = (
    <section className="st-panel" data-testid="us-sozlama">
      <h3>Studiya sozlamalari</h3>
      <label className="us-f">Standart brend
        <select className="input" value={set.defaultBrand ?? ""} onChange={(e) => setSet({ ...set, defaultBrand: Number(e.target.value) || null })} data-testid="us-set-brand">
          <option value="">Oxirgi ishlatilgan</option>{p.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select></label>
      <label className="us-f">Standart caption uslubi
        <select className="input" value={set.caption} onChange={(e) => setSet({ ...set, caption: e.target.value })} data-testid="us-set-caption">
          <option value="none">Yo&apos;q</option>{p.captions.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select></label>
      <label className="us-f">Musiqa kayfiyati
        <select className="input" value={set.music} onChange={(e) => setSet({ ...set, music: e.target.value })} data-testid="us-set-music">
          <option value="none">Yo&apos;q</option>{p.moods.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select></label>
      <div className="us-f">Mavzu<ModeToggle mode={p.mode} /></div>
      <p className="us-hint">Caption va musiqa Videomontaj markazida standart tanlov bo&apos;ladi (musiqa — shu kayfiyatdagi birinchi trek).</p>
      <button type="button" className="st-btn pri" disabled={busy} onClick={() => act(() => saveUsSettings(set), () => setMsg("Saqlandi."))} data-testid="us-set-save">Saqlash</button>
    </section>
  );

  const h = new Date().getHours();
  const salom = h < 5 ? "Xayrli tun" : h < 11 ? "Xayrli tong" : h < 18 ? "Xayrli kun" : "Xayrli kech";
  // varaq .us dan tashqarida: .us kirish animatsiyasi (transform) position:fixed ni sahifa ichiga qamab qo'ymasin
  return (<>
    <div className="us" data-testid="us-page">
      <SegSwitch on="umumiy" brands={p.brands.map((b) => ({ slug: b.slug, name: b.name }))} brand={sel ? { slug: sel.slug, name: sel.name } : null} />
      <div className="st-top">
        <div><small suppressHydrationWarning>{salom}, {p.first} · Studiya</small><h1>{p.tab === "bosh" ? "Umumiy studiya" : NAV.find((n) => n[0] === p.tab)?.[2]}</h1></div>
        {p.tab !== "bosh" && <small className="us-sub">{p.tab === "yaratish" ? "Vositani tanlang" : p.tab === "kutubxona" ? "Fayllar, uslublar, brendlar" : p.tab === "navbat" ? "Hamma brendlar ishlari bir joyda" : "Standart tanlovlar"}</small>}
      </div>
      {p.classic && <nav className="st-sub" data-testid="us-tabs">{NAV.map(([k, , l]) => <Link key={k} href={tabHref(k)} className={p.tab === k ? "on" : ""}>{l}</Link>)}</nav>}
      {msg && <div className="mj-msg" data-testid="us-msg">{msg}</div>}
      {p.tab === "bosh" ? bosh : p.tab === "yaratish" ? yaratish : p.tab === "kutubxona" ? lib : p.tab === "navbat" ? navbat : sozlama}
    </div>
      {sheet && (
        <div className="st-sheet us-sheet" data-testid="us-sheet">
          <div className="in">
            <button type="button" className="us-back" onClick={() => setSheet(null)} data-testid="us-sheet-close"><Ico n="left" s="s" />Orqaga</button>
            {sheet.k === "tool" && <ToolForm s={sheet} set={setSheet} p={p} busy={busy} act={act} onStarted={(id) => setSheet({ k: "job", id: id! })} />}
            {sheet.k === "job" && <JobSheet j={p.jobs.find((x) => x.id === sheet.id)} busy={busy} act={act} again={(j) => isUsTool(j.tool) && setSheet(toolSheet(j.tool, j.params, j.brandId))} openStyle={(id) => setSheet({ k: "style", id })} close={() => setSheet(null)} />}
            {sheet.k === "style" && <StyleSheet s={p.styles.find((x) => x.id === sheet.id)} busy={busy} act={act} close={() => setSheet(null)} sel={sel} />}
            {sheet.k === "kit" && <KitSheet b={p.brands.find((x) => x.id === sheet.brandId)!} assets={p.assets.filter((a) => a.brandId === sheet.brandId && a.kind === "image")} fonts={p.fonts} busy={busy} act={act} close={() => setSheet(null)} />}
            {msg && <div className="mj-msg" data-testid="us-sheet-msg">{msg}</div>}
          </div>
        </div>
      )}
  </>);
}

function JobRow({ j, open }: { j: UsJob; open: () => void }) {
  const s = statusOf(j.status);
  return (
    <button type="button" className="us-job" onClick={open} data-testid={`us-job-${j.id}`} data-status={s} data-tool={j.tool}>
      <span className={`us-th g-${j.tool}`} style={j.poster ? { backgroundImage: `url('/media/${j.poster}')` } : undefined}>{!j.poster && <Ico n="spark" s="s" />}</span>
      <span className="b">
        <b>{j.title}</b>
        <small>{TOOL_NAME[j.tool] ?? j.tool} · <span className="st-tag">{j.brand}</span> · {ago(j.createdAt)} · <span className={`st-tag us-s-${s}`} data-testid="us-job-status">{STATUS_LABEL[s]}</span></small>
        {(s === "running" || s === "queued") && <><small>{j.stage}</small><span className="us-bar"><i style={{ width: `${Math.max(3, j.progress)}%` }} /></span></>}
        {s === "failed" && <small className="us-err">{niceErr(j.error)}</small>}
      </span>
    </button>
  );
}

type Act = (f: () => Promise<{ error?: string; ok?: boolean; id?: number }>, after?: (id?: number) => void) => void;

function JobSheet({ j, busy, act, again, openStyle, close }: { j: UsJob | undefined; busy: boolean; act: Act; again: (j: UsJob) => void; openStyle: (id: number) => void; close: () => void }) {
  const [copied, setCopied] = useState(false);
  if (!j) return <div className="us-empty">Ish topilmadi.</div>;
  const s = statusOf(j.status);
  const us = isUsTool(j.tool);
  const imgs = j.files.filter((f) => f.kind === "image"), vids = j.files.filter((f) => f.kind === "video"), files = j.files.filter((f) => f.kind === "file" || f.kind === "text");
  return (
    <div data-testid="us-job-sheet" data-status={s}>
      <h2>{j.title}</h2>
      <p className="us-hint">{TOOL_NAME[j.tool] ?? j.tool} · {j.brand} · {ago(j.createdAt)} oldin · <span className={`st-tag us-s-${s}`} data-testid="us-sheet-status">{STATUS_LABEL[s]}</span></p>
      {(s === "queued" || s === "running") && <div className="st-panel"><h3>{j.stage || "Navbatda"}</h3><span className="us-bar"><i style={{ width: `${Math.max(3, j.progress)}%` }} /></span><p className="us-hint">Sahifani yopsangiz ham ish davom etadi.</p></div>}
      {s === "failed" && <div className="st-panel" data-testid="us-sheet-error"><h3 className="us-err">Xato</h3><p>{niceErr(j.error)}</p><details><summary>Texnik tafsilot</summary><pre>{j.error}</pre></details></div>}
      {s === "waiting" && j.itemId && <div className="st-panel"><h3>Reja tasdig&apos;i kutilmoqda</h3><Link className="st-btn sm" href={`/kontent/${j.itemId}`}>Kontentni ochish</Link></div>}
      {vids.map((v) => <div key={v.path} className="us-media"><video src={`/media/${v.path}`} controls playsInline preload="metadata" poster={j.poster ? `/media/${j.poster}` : undefined} /><a className="st-btn sm pri" href={`/media/${v.path}`} download data-testid="us-dl-video">Yuklab olish · {v.label}{v.size ? ` · ${size(v.size)}` : ""}</a></div>)}
      {j.text && (
        <div className="st-panel" data-testid="us-sheet-caption"><h3>Caption <button type="button" className="st-btn sm" onClick={() => { void navigator.clipboard?.writeText(j.text!).catch(() => {}); setCopied(true); }} data-testid="us-copy">{copied ? "Nusxa olindi" : "Nusxa"}</button></h3>
          <pre>{j.text}</pre>
          {j.hooks.length > 0 && <div className="us-kv"><b>Hooklar</b>{j.hooks.map((x, i) => <span key={i}>• {x}</span>)}</div>}
          {j.cta.length > 0 && <div className="us-kv"><b>CTA</b>{j.cta.map((x, i) => <span key={i}>• {x}</span>)}</div>}
        </div>
      )}
      {j.tool === "style" && j.style && <button type="button" className="st-btn pri" onClick={() => openStyle(j.style!)} data-testid="us-open-style">Uslubni ochish</button>}
      {files.length > 0 && <div className="st-panel" data-testid="us-sheet-files"><h3>Fayllar</h3><div className="us-files">{files.map((f) => <a key={f.path} href={`/media/${f.path}`} download data-testid="us-file">{f.label}<small>{size(f.size)}</small></a>)}</div></div>}
      {imgs.length > 0 && <div className="us-hs" data-testid="us-sheet-images">{imgs.map((f) => <a key={f.path} href={`/media/${f.path}`} download title={f.label}><img src={`/media/${f.path}`} alt={f.label} loading="lazy" /></a>)}</div>}
      {j.note && <p className="us-hint">{j.note}</p>}
      <div className="mj-row us-acts">
        {(s === "done" || s === "failed") && <button type="button" className="st-btn" disabled={busy} onClick={() => act(() => retryUsJob(j.id))} data-testid="us-retry">Qayta</button>}
        {(s === "done" || s === "failed") && us && <button type="button" className="st-btn" onClick={() => again(j)} data-testid="us-again">Sozlab qayta</button>}
        {(s === "queued" || (s === "running" && us)) && !j.itemId && <button type="button" className="st-btn" disabled={busy} onClick={() => act(() => cancelUsJob(j.id))} data-testid="us-cancel">To&apos;xtatish</button>}
        {j.itemId && <Link className="st-btn" href={`/kontent/${j.itemId}`}>Kontentni ochish</Link>}
        {!isActive(j.status) && <button type="button" className="st-btn" disabled={busy} onClick={() => act(() => deleteUsJob(j.id), close)} data-testid="us-delete">O&apos;chirish</button>}
      </div>
      {j.log.length > 0 && <div className="st-panel"><h3>Jarayon</h3><div className="us-log" data-testid="us-log">{j.log.slice(-30).map((l, i) => <div key={i}>{l}</div>)}</div></div>}
    </div>
  );
}

function StyleSheet({ s, busy, act, close, sel }: { s: UsStyleV | undefined; busy: boolean; act: Act; close: () => void; sel: UsBrand | null }) {
  if (!s) return <div className="us-empty">Uslub topilmadi.</div>;
  const c = s.card;
  const kv = (v: unknown, n: string) => (Array.isArray(v) ? v.length : v) ? <div className="us-kv"><b>{n}</b>{Array.isArray(v) ? v.map((x, i) => <span key={i}>• {String(x)}</span>) : <span>{String(v)}</span>}</div> : null;
  return (
    <div data-testid="us-style-sheet">
      <h2>{s.name}</h2><p className="us-hint">{s.source} · {s.brand}</p>
      {s.sheet && <div className="us-media"><img src={`/media/${s.sheet}`} alt="" /></div>}
      <div className="st-panel"><h3>Palitra</h3><div className="us-pal" data-testid="us-style-palette">{(c.palette ?? []).map((x, i) => <span key={i}><i style={{ background: x.hex }} />{x.role || x.hex}</span>)}{!(c.palette ?? []).length && <small>Palitra yo&apos;q (kadr berilmagan).</small>}</div></div>
      <div className="st-panel"><h3>Qanday ishlatiladi</h3>
        <div className="us-sw" data-testid="us-style-mode">{[["inspired", "Ilhom (brend ranglari)"], ["copy", "Nusxa (aynan)"]].map(([k, n]) => <button type="button" key={k} className={s.mode === k ? "on" : ""} disabled={busy} onClick={() => act(() => setStyleMode(s.id, k))} data-v={k}>{n}</button>)}</div>
        <p className="us-hint">Ilhom: ritm, harakat, kompozitsiya olinadi, ranglar sizniki. Nusxa: ranglar va shriftlar ham referensdagidek.</p>
        <div className="mj-row">
          <Link className="st-btn sm pri" href={`/studio/videomontaj?tool=montaj&brand=${sel?.slug ?? ""}`}>Montaj</Link>
          <Link className="st-btn sm" href={`/studio/videomontaj?tool=motion&brand=${sel?.slug ?? ""}`}>Motion</Link>
          <Link className="st-btn sm" href={`/studio/videomontaj?tool=karusel&brand=${sel?.slug ?? ""}`}>Karusel</Link>
        </div>
      </div>
      <div className="st-panel" data-testid="us-style-analysis"><h3>Tahlil</h3>
        {c.summary && <p>{c.summary}</p>}
        {kv(c.typography, "Shrift")}{kv(c.layout, "Kompozitsiya")}{kv(c.motion, "Harakat")}{kv(c.pacing, "Ritm")}{kv(c.subtitles, "Subtitr")}{kv(c.audio, "Audio")}{kv(c.hook, "Hook")}{kv(c.do, "Takrorlash")}{kv(c.dont, "Qochish")}
        {c.by === "heuristic" && <p className="mj-warn small">Claude ishlamadi — karta faqat o&apos;lchovlardan.</p>}
        {c.note && <p className="us-hint">{c.note}</p>}
      </div>
      <button type="button" className="st-btn" disabled={busy} onClick={() => act(() => deleteUsStyle(s.id), close)} data-testid="us-style-del">O&apos;chirish</button>
    </div>
  );
}

function KitSheet({ b, assets, fonts, busy, act, close }: { b: UsBrand; assets: UsAsset[]; fonts: string[]; busy: boolean; act: Act; close: () => void }) {
  const [k, setK] = useState(b.kit);
  const col = (key: "bg" | "text" | "accent" | "accent2" | "muted", n: string) => (
    <label className="us-col">{n}<input type="color" value={k[key]} onChange={(e) => setK({ ...k, [key]: e.target.value.toUpperCase() })} data-testid={`us-kit-${key}`} /><input className="input" value={k[key]} onChange={(e) => setK({ ...k, [key]: e.target.value })} /></label>
  );
  return (
    <div data-testid="us-kit-sheet">
      <h2>Brend-kit · {b.name}</h2><p className="us-hint">Taqdimot va muqovalarga qo&apos;llanadi</p>
      <div className="us-kitpv" style={{ background: k.bg, color: k.text }}><b style={{ fontFamily: `'${k.fontHead}'`, color: k.accent }}>{b.name}</b><small style={{ color: k.muted }}>{k.handle || "@"}</small><i style={{ background: k.accent2 }} /></div>
      <label className="us-f">Handle / kontakt<input className="input" value={k.handle} onChange={(e) => setK({ ...k, handle: e.target.value })} data-testid="us-kit-handle" /></label>
      <div className="st-panel us-cols">{col("bg", "Fon")}{col("text", "Matn")}{col("accent", "Aksent")}{col("accent2", "Aksent 2")}{col("muted", "Ikkilamchi")}</div>
      <label className="us-f">Sarlavha shrifti<select className="input" value={k.fontHead} onChange={(e) => setK({ ...k, fontHead: e.target.value })} data-testid="us-kit-fhead">{fonts.map((f) => <option key={f}>{f}</option>)}</select></label>
      <label className="us-f">Matn shrifti<select className="input" value={k.fontBody} onChange={(e) => setK({ ...k, fontBody: e.target.value })} data-testid="us-kit-fbody">{fonts.map((f) => <option key={f}>{f}</option>)}</select></label>
      <div className="us-f">Logo (rasm yuklamalardan)
        {assets.length ? <div className="us-ag sm">{assets.slice(0, 9).map((a) => <button type="button" key={a.id} className={`us-as ${k.logoAssetId === a.id ? "on" : ""}`} style={{ backgroundImage: `url('/media/${a.thumb}')` }} onClick={() => setK({ ...k, logoAssetId: k.logoAssetId === a.id ? null : a.id })} aria-label={a.name} />)}</div> : <small className="us-hint">Avval shu brendga rasm yuklang</small>}
      </div>
      <div className="mj-row">
        <button type="button" className="st-btn pri" disabled={busy} onClick={() => act(() => saveUsKit(b.id, k), close)} data-testid="us-kit-save">Saqlash</button>
        {b.custom && <button type="button" className="st-btn" disabled={busy} onClick={() => act(() => resetUsKit(b.id), close)} data-testid="us-kit-reset">Brend profilidagiga qaytarish</button>}
      </div>
    </div>
  );
}

function Uploader({ brands, def, onDone, setMsg, testid, onAsset }: { brands: UsBrand[]; def: number | null; onDone: () => void; setMsg: (s: string | null) => void; testid: string; onAsset?: (id: number) => void }) {
  const [b, setB] = useState(def ?? brands[0]?.id ?? 0);
  const [up, setUp] = useState<string | null>(null);
  async function go(files: FileList | null) {
    if (!files?.length) return;
    for (const f of Array.from(files)) {
      setUp(`${f.name} yuklanmoqda…`);
      const r = await fetch(`/api/montaj/asset?brand=${b}&name=${encodeURIComponent(f.name)}`, { method: "PUT", body: f });
      const j = await r.json().catch(() => ({ error: "Yuklashda xato" }));
      if (!r.ok || j.error) { setUp(null); setMsg(j.error ?? "Yuklashda xato"); return; }
      onAsset?.(j.asset.id);
    }
    setUp(null);
    onDone();
  }
  return (
    <div className="us-up">
      {!onAsset && brands.length > 1 && <select className="input" value={b} onChange={(e) => setB(Number(e.target.value))} aria-label="Brend" data-testid={`${testid}-brand`}>{brands.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
      <label className="st-btn sm"><input type="file" multiple hidden accept="video/*,image/*,audio/*,.mp4,.mov,.m4v,.webm,.png,.jpg,.jpeg,.webp,.mp3,.m4a,.wav" onChange={(e) => void go(e.target.files)} data-testid={testid} /><Ico n="upload" s="xs" />Yuklash</label>
      {up && <small className="us-hint">{up}</small>}
    </div>
  );
}

function ToolForm({ s, set, p, busy, act, onStarted }: { s: Extract<Sheet, { k: "tool" }>; set: (s: Sheet) => void; p: Props; busy: boolean; act: Act; onStarted: (id?: number) => void }) {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [tplName, setTplName] = useState("");
  const v = s.p;
  const upd = (k: string, x: unknown) => set({ ...s, p: { ...v, [k]: x } });
  const chips = (k: string, opts: [string | number, string][], multi = false) => (
    <div className="us-chips wrap" data-testid={`us-f-${k}`}>{opts.map(([x, l]) => {
      const on = multi ? (v[k] as unknown[]).includes(x) : String(v[k]) === String(x);
      return <button type="button" key={String(x)} className={on ? "on" : ""} data-v={String(x)} onClick={() => upd(k, multi ? (on ? (v[k] as unknown[]).filter((y) => y !== x) : [...(v[k] as unknown[]), x]) : x)}>{l}</button>;
    })}</div>
  );
  const brandAssets = p.assets.filter((a) => a.brandId === s.brandId);
  const pick = (kinds: string[], label: string) => (
    <div className="us-f">{label}
      <div className="us-ag sm" data-testid="us-f-assets">
        {brandAssets.filter((a) => kinds.includes(a.kind)).slice(0, 30).map((a) => (
          <button type="button" key={a.id} className={`us-as ${v.asset === a.id ? "on" : ""}`} style={a.thumb ? { backgroundImage: `url('/media/${a.thumb}')` } : undefined} onClick={() => upd("asset", v.asset === a.id ? null : a.id)} data-testid={`us-pick-${a.id}`} title={a.name}>
            <span className="k">{a.kind === "video" ? `${Math.round(a.durS ?? 0)} s` : "rasm"}</span><span className="nm">{a.name}</span>
          </button>
        ))}
      </div>
      <Uploader key={s.brandId} brands={p.brands} def={s.brandId} onDone={() => router.refresh()} setMsg={setErr} testid="us-f-upload" onAsset={(id) => set({ ...s, p: { ...v, asset: id } })} />
      {err && <small className="us-err">{err}</small>}
    </div>
  );
  const tpls = p.templates.filter((t) => t.type === s.tool);
  const T = APPS.find((a) => a.tool === s.tool)!;
  return (
    <div data-testid={`us-form-${s.tool}`}>
      <h2>{T.name}</h2><p className="us-hint">{T.desc}</p>
      {tpls.length > 0 && <div className="us-chips" data-testid="us-f-tpls">{tpls.map((t) => <button type="button" key={t.id} onClick={() => set({ ...s, p: { ...v, ...t.params } })} data-testid={`us-tplapply-${t.id}`}><Ico n="copy" s="xs" />{t.name}</button>)}</div>}
      <div className="us-f">Brend{p.brands.length > 1 ? <div className="us-chips wrap" data-testid="us-f-brand">{p.brands.map((b) => <button type="button" key={b.id} className={s.brandId === b.id ? "on" : ""} onClick={() => set({ ...s, brandId: b.id, p: { ...v, asset: null } })} data-v={b.slug}>{b.name}</button>)}</div> : <b> {p.brands[0]?.name}</b>}</div>
      {s.tool === "deck" && <>
        <label className="us-f">Taqdimot mavzusi<input className="input" value={String(v.topic)} onChange={(e) => upd("topic", e.target.value)} placeholder="Masalan: yangi xizmat — hamkorlar uchun" data-testid="us-f-topic" /></label>
        <label className="us-f">Brif: maqsad, asosiy fikrlar, raqamlar<textarea className="input" rows={4} value={String(v.text)} onChange={(e) => upd("text", e.target.value)} data-testid="us-f-text" /></label>
        <div className="us-f">Slaydlar soni{chips("count", DECK_COUNTS.map((n) => [n, String(n)]))}</div>
        <div className="us-f">Dizayn{chips("theme", DECK_THEME_OPTS)}</div>
        <label className="us-f">Auditoriya<input className="input" value={String(v.audience)} onChange={(e) => upd("audience", e.target.value)} data-testid="us-f-audience" /></label>
        <div className="us-f">Til{chips("lang", DECK_LANGS)}</div>
      </>}
      {s.tool === "post" && <>
        {pick(["video", "image"], "Video yoki rasm")}
        <label className="us-f">Yoki matn / mavzu<textarea className="input" rows={3} value={String(v.text)} onChange={(e) => upd("text", e.target.value)} data-testid="us-f-text" /></label>
        <label className="us-f">Qo&apos;shimcha talab<input className="input" value={String(v.note)} onChange={(e) => upd("note", e.target.value)} placeholder="Masalan: kursga yozilishga chaqiruv" data-testid="us-f-note" /></label>
        <p className="us-hint">6 muqova (9:16 va 4:5) brend-kit ranglari va shriftida chiziladi; rasm yoki video bo&apos;lsa — uning kadri ustida.</p>
      </>}
      {s.tool === "style" && <>
        <label className="us-f">Havola (Instagram, Pinterest, TikTok, YouTube, Behance…)<input className="input" value={String(v.url)} onChange={(e) => upd("url", e.target.value)} placeholder="https://…" data-testid="us-f-url" /></label>
        <p className="us-hint">Havola matn sifatida saqlanadi — sayt ochilmaydi. Aniq tahlil uchun video yoki rasmni yuklang.</p>
        {pick(["video", "image"], "Yoki o'z faylingiz")}
        <label className="us-f">Nomi (ixtiyoriy)<input className="input" value={String(v.name)} onChange={(e) => upd("name", e.target.value)} data-testid="us-f-name" /></label>
        <div className="us-f">Rejim{chips("mode", [["inspired", "Ilhom"], ["copy", "Nusxa"]])}</div>
        <p className="us-hint">Ilhom — harakat va ritm olinadi, ranglar brendingizniki. Nusxa — ranglar, shrift va kompozitsiya ham aynan.</p>
        <label className="us-f">Nimaga e&apos;tibor bersin (ixtiyoriy)<textarea className="input" rows={2} value={String(v.note)} onChange={(e) => upd("note", e.target.value)} placeholder="Masalan: subtitr animatsiyasi va o'tishlar yoqdi" data-testid="us-f-note" /></label>
      </>}
      {s.tool === "export" && <>
        {pick(["video"], "Video")}
        <div className="us-f">Formatlar{chips("formats", Object.keys(FORMATS).map((f) => [f, f]), true)}</div>
        <div className="us-f">Sig&apos;dirish{chips("fit", FITS)}</div>
      </>}
      <label className="us-f">Ish nomi (ixtiyoriy)<input className="input" value={s.title} onChange={(e) => set({ ...s, title: e.target.value })} data-testid="us-f-title" /></label>
      <div className="mj-row">
        <button type="button" className="st-btn pri" disabled={busy} onClick={() => act(() => createUsJob({ brandId: s.brandId, tool: s.tool, title: s.title, params: v }), onStarted)} data-testid="us-submit"><Ico n="spark" s="s" />Boshlash</button>
      </div>
      <div className="mj-row us-tplrow">
        <input className="input" value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="Shablon nomi" data-testid="us-tplname" />
        <button type="button" className="st-btn sm" disabled={busy || tplName.trim().length < 2} onClick={() => act(() => saveUsTemplate({ name: tplName, type: s.tool, params: v }), () => setTplName(""))} data-testid="us-tplsave"><Ico n="copy" s="xs" />Shablon sifatida saqlash</button>
      </div>
    </div>
  );
}
