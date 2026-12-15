"use client";
/** v2.7-port P3: Videomontaj markazi — asboblar, galereya, tanlov chiplari, shablon galereyalari, natijalar */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import type { CapSpec } from "@/lib/montaj/captions";
import type { CarouselStyle } from "@/lib/montaj/library";
import type { JobV } from "@/lib/montaj/view";
import { approveMjPlan, createMjJob, deleteMjAsset, deleteMjJob, deleteMjTemplate, requestPreviews, retryMjJob, saveCaptionTemplate } from "@/app/montaj-center-actions";

type Asset = { id: number; kind: string; name: string; path: string; thumb: string | null; durS: number | null };
type Own = { id: number; kind: string; name: string; source: string; spec: Record<string, unknown> };
type Expert = { id: string; name: string; desc: string; caption: CapSpec | null; grade: string; fx: string[] };
type Font = { name: string; file: string; cat: string; desc: string };
type Props = {
  brand: { id: number; slug: string; name: string; accent: string | null };
  brands: { slug: string; name: string }[];
  tool: string; selected: number | null; assets: Asset[]; jobs: JobV[];
  captions: CapSpec[]; own: Own[]; experts: Expert[]; carousels: CarouselStyle[]; genres: Record<string, string>;
  grades: Record<string, { name: string; css: string }>; hooks: Record<string, string>; paces: Record<string, string>;
  tracks: { id: number; name: string; mood: string }[]; sfx: string[]; fonts: Font[];
  previews: Record<string, string>; previewBusy: boolean;
  /** v2.7-port P7: Umumiy studiya sozlamasidagi standart caption va musiqa (bo'lmasa — avvalgidek) */
  defCaption?: string; defMusic?: number | null;
};

const TOOLS: [string, string, string][] = [
  ["auto", "Avto", "Bir nechta klip → bitta video (backstage)"],
  ["expert", "Expert", "Gapiruvchi video: shablon, subtitr, grafika"],
  ["montaj", "Montaj", "O'rganilgan uslub bo'yicha"],
  ["caption", "Caption", "Videoga subtitr"],
  ["format", "Format", "9:16 — odamni kuzatib"],
  ["motion", "Motion", "Mavzudan motion video"],
  ["karusel", "Karusel", "Uslub va janr bilan karusel"],
];
const POS: [string, string][] = [["past", "Past"], ["orta", "O'rta"], ["tepa", "Tepa"]];
const BROLL: [string, string][] = [["none", "Yo'q"], ["avto", "Avto"], ["motion", "Motion grafika"], ["galereya", "O'z galereyam"], ["yuklash", "Yuklash"]];
const ST: Record<string, string> = { queued: "Navbatda", running: "Ishlanmoqda", awaiting_plan: "Reja tasdig'i kutilmoqda", done: "Tayyor", failed: "Xato" };
const rgba = (hex: string, a: number) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

/** Caption jonli ko'rinishi (CSS) — renderdagi bilan bir xil spec */
export function CapLine({ s, text, pos, transparent, accent }: { s: CapSpec; text: string; pos?: string; transparent?: boolean; accent?: string | null }) {
  const words = text.split(/\s+/).filter(Boolean).slice(0, Math.max(1, s.words));
  const op = transparent ? Math.min(s.box_opacity, 0.35) : s.box_opacity;
  const active = accent || s.active;
  const p = pos || s.pos;
  return (
    <div className={`mj-cap mj-cap-${p}`} data-testid="mj-cap-line">
      <span style={{ fontFamily: `'${s.font}'`, fontSize: `${Math.round(s.size / 5.4)}px`, textTransform: s.upper ? "uppercase" : "none", color: s.color, background: s.box ? rgba(s.box_color, op) : "transparent", WebkitTextStroke: s.outline && !s.box ? `${Math.max(0.5, s.outline / 6)}px ${s.outline_color}` : undefined, padding: s.box ? "2px 8px" : 0, borderRadius: 6, backdropFilter: s.box && op < 0.6 ? "blur(6px)" : undefined }}>
        {words.map((w, i) => (
          <span key={i} style={i === words.length - 1 ? { color: s.kw_color || active, fontSize: `${s.kw_scale * 100}%`, fontFamily: s.kw_font ? `'${s.kw_font}'` : undefined, background: s.kw_box || undefined } : s.karaoke && i === 0 ? { color: active } : undefined}>{w}{i < words.length - 1 ? " " : ""}</span>
        ))}
      </span>
    </div>
  );
}

export default function Center(p: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [multi, setMulti] = useState<number[]>(p.selected ? [p.selected] : []);
  const [chips, setChips] = useState<Record<string, string | boolean>>({ caption: p.tool === "auto" ? "none" : (p.defCaption ?? "bold"), capPos: "", transparent: false, hook: "plashka", music: p.defMusic ? String(p.defMusic) : "none", sfx: "none", grade: "", pace: "mid", format: "9:16", broll: "none", template: "", images: "none", brandColors: false, genre: "talim" });
  const [note, setNote] = useState("");
  const [title, setTitle] = useState("");
  const [up, setUp] = useState<string | null>(null);
  const [edit, setEdit] = useState<(CapSpec & { tid?: number | null }) | null>(null);
  const set = (k: string, v: string | boolean) => setChips((c) => ({ ...c, [k]: v }));
  const sel = p.assets.find((a) => a.id === p.selected) ?? null;
  const ownCaps: CapSpec[] = useMemo(() => p.own.filter((t) => t.kind === "caption").map((t) => ({ ...p.captions[0], ...(t.spec as Partial<CapSpec>), id: `mj:${t.id}`, name: t.name, custom: true })), [p.own, p.captions]);
  const allCaps = [...p.captions, ...ownCaps];
  const capSpec = allCaps.find((c) => c.id === chips.caption) ?? null;
  const learned = (k: string[]) => p.own.filter((t) => t.source === "learned" && k.includes(t.kind));
  const running = p.jobs.some((j) => j.status === "queued" || j.status === "running") || p.previewBusy;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [running, router]);

  const q = (o: Record<string, string | number | null | undefined>) => {
    const u = new URLSearchParams({ brand: p.brand.slug, tool: p.tool, ...(p.selected ? { a: String(p.selected) } : {}) });
    for (const [k, v] of Object.entries(o)) if (v === null || v === undefined || v === "") u.delete(k); else u.set(k, String(v));
    return `/studio/videomontaj?${u}`;
  };

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    let last: number | null = null;
    for (const f of Array.from(files)) {
      setUp(`${f.name} yuklanmoqda…`);
      const r = await fetch(`/api/montaj/asset?brand=${p.brand.id}&name=${encodeURIComponent(f.name)}`, { method: "PUT", body: f });
      const j = await r.json().catch(() => ({ error: "Yuklashda xato" }));
      if (!r.ok || j.error) { setUp(null); setMsg(j.error ?? "Yuklashda xato"); return; }
      if (j.asset?.kind === "video") last = j.asset.id;
    }
    setUp(null);
    if (last && p.tool !== "auto") router.push(q({ a: last })); else router.refresh();
  }

  function run(template?: string) {
    setMsg(null);
    const params = { ...chips, template: template ?? chips.template, note, caption: chips.caption, pace: p.tool === "karusel" ? chips.genre : chips.pace, brollAssets: chips.broll === "galereya" || chips.broll === "yuklash" || chips.images === "own" ? multi.filter((id) => p.assets.find((a) => a.id === id)?.kind === "image") : [] };
    const assets = p.tool === "auto" ? multi : p.selected ? [p.selected] : [];
    start(async () => {
      const r = await createMjJob({ brandId: p.brand.id, tool: p.tool, title, assets, params });
      if (r.error) setMsg(r.error);
      else { setMsg("Ish navbatga qo'yildi — natija pastda chiqadi."); router.refresh(); }
    });
  }

  const thumbOf = (a: Asset | null) => (a?.thumb ? `/media/${a.thumb}` : undefined);
  const needVideo = ["expert", "montaj", "caption", "format"].includes(p.tool);
  const vids = p.assets.filter((a) => a.kind === "video");

  return (
    <div className="mj" data-testid="mj-center">
      <style>{p.fonts.map((f) => `@font-face{font-family:'${f.name}';src:url('/api/montaj/font/${f.file}') format('truetype');font-display:swap}`).join("")}</style>
      <div className="st-top">
        <div><small>Bitta joyda: montaj, subtitr, format, motion, karusel</small><h1>Videomontaj markazi</h1></div>
        <Link href={`/studio/uslub?brand=${p.brand.slug}`} className="st-btn sm" data-testid="mj-to-uslub">Uslub o&apos;rgatish</Link>
      </div>
      {p.brands.length > 1 && (
        <div className="st-seg" data-testid="mj-brands">{p.brands.map((b) => <Link key={b.slug} href={`/studio/videomontaj?brand=${b.slug}&tool=${p.tool}`} className={b.slug === p.brand.slug ? "on" : ""}>{b.name}</Link>)}</div>
      )}
      <div className="mj-tools" data-testid="mj-tools">
        {TOOLS.map(([k, l, d]) => (
          <Link key={k} href={q({ tool: k })} className={p.tool === k ? "on" : ""} data-testid={`mj-tool-${k}`}><b>{l}</b><small>{d}</small></Link>
        ))}
      </div>

      {/* Galereya: o'z videolari, rasmlar */}
      {p.tool !== "motion" && (
        <section className="st-panel" data-testid="mj-gallery">
          <h3>{p.tool === "auto" ? "Klip(lar)ni tanlang" : p.tool === "karusel" ? "O'z rasmlaringiz (ixtiyoriy)" : "Videoni tanlang"}</h3>
          <div className="mj-assets">
            <label className="mj-add" data-testid="mj-upload-label">
              <input type="file" multiple hidden accept="video/*,image/*,.mp4,.mov,.m4v,.webm,.png,.jpg,.jpeg,.webp" onChange={(e) => void upload(e.target.files)} data-testid="mj-upload" />
              <span>+ Yuklash</span><small>video yoki rasm</small>
            </label>
            {p.assets.length === 0 && <div className="mj-empty">Hali fayl yo&apos;q — videoni yuklang.</div>}
            {p.assets.map((a) => {
              const on = p.tool === "auto" || p.tool === "karusel" || chips.broll === "galereya" || chips.broll === "yuklash" ? multi.includes(a.id) : a.id === p.selected;
              const pick = () => {
                if (p.tool === "auto" || p.tool === "karusel" || (a.kind === "image" && (chips.broll === "galereya" || chips.broll === "yuklash"))) setMulti((m) => (m.includes(a.id) ? m.filter((x) => x !== a.id) : [...m, a.id]));
                else if (a.kind === "video") router.push(q({ a: a.id }));
              };
              return (
                <div key={a.id} className={`mj-asset ${on ? "on" : ""}`} data-testid={`mj-asset-${a.id}`} data-kind={a.kind}>
                  <button type="button" onClick={pick} style={a.thumb ? { backgroundImage: `url('/media/${a.thumb}')` } : undefined}>
                    <span>{a.kind === "video" ? `${a.durS ?? "?"} s` : a.kind === "image" ? "rasm" : "audio"}</span>
                  </button>
                  <div className="mj-an" title={a.name}>{a.name}</div>
                  <button type="button" className="mj-x" aria-label="O'chirish" onClick={() => start(async () => { await deleteMjAsset(a.id); router.refresh(); })}>×</button>
                </div>
              );
            })}
          </div>
          {up && <div className="muted small" data-testid="mj-uploading">{up}</div>}
        </section>
      )}

      {/* Tanlovlar */}
      <section className="st-panel" data-testid="mj-options">
        <h3>Tanlovlar</h3>
        <div className="mj-opt"><label>Nom</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={sel?.name ?? ""} data-testid="mj-title" /></div>
        {(p.tool === "motion" || p.tool === "karusel" || p.tool === "expert" || p.tool === "montaj") && (
          <div className="mj-opt"><label>{p.tool === "motion" || p.tool === "karusel" ? "Mavzu" : "Izoh (ixtiyoriy)"}</label><textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} data-testid="mj-note" /></div>
        )}
        {["expert", "montaj", "caption", "auto"].includes(p.tool) && (
          <div className="mj-opt"><label>Caption</label><Chips v={chips} set={set} k="caption" testid="mj-chip-caption" opts={[["none", "Yo'q"], ...allCaps.map((c) => [c.id, c.name] as [string, string])]} /></div>
        )}
        {["expert", "montaj", "caption"].includes(p.tool) && chips.caption !== "none" && (
          <div className="mj-opt"><label>Joyi</label><Chips v={chips} set={set} k="capPos" testid="mj-chip-pos" opts={[["", "Uslubdagidek"], ...POS]} />
            <label className="mj-tg"><input type="checkbox" checked={!!chips.transparent} onChange={(e) => set("transparent", e.target.checked)} data-testid="mj-transparent" /> Shaffof plashka</label>
            {p.brand.accent && <label className="mj-tg"><input type="checkbox" checked={!!chips.brandColors} onChange={(e) => set("brandColors", e.target.checked)} data-testid="mj-brandkit" /> Brend-kit rangi</label>}
          </div>
        )}
        {["expert", "montaj"].includes(p.tool) && <div className="mj-opt"><label>Hook</label><Chips v={chips} set={set} k="hook" testid="mj-chip-hook" opts={[["none", "Yo'q"], ...Object.entries(p.hooks)]} /></div>}
        {["expert", "montaj", "auto"].includes(p.tool) && (
          <div className="mj-opt"><label>Musiqa</label>
            <Chips v={chips} set={set} k="music" testid="mj-chip-music" opts={[["none", "Yo'q"], ...p.tracks.map((t) => [String(t.id), t.name] as [string, string])]} />
            {p.tracks.length === 0 && <small className="muted">Musiqa kutubxonasi bo&apos;sh — <Link href={`/studio/kontent?brand=${p.brand.slug}`}>Kontent</Link> bo&apos;limida trek qo&apos;shing.</small>}
          </div>
        )}
        {["expert", "montaj"].includes(p.tool) && (
          <div className="mj-opt"><label>SFX</label>
            <Chips v={chips} set={set} k="sfx" testid="mj-chip-sfx" opts={[["none", "Yo'q"], ...p.sfx.map((f) => [f, f.replace(/\.[^.]+$/, "")] as [string, string])]} />
            {p.sfx.length === 0 && <small className="muted">Mahalliy SFX kutubxonasi bo&apos;sh (agents-pack/library/sfx).</small>}
          </div>
        )}
        {["expert", "montaj", "caption", "auto"].includes(p.tool) && <div className="mj-opt"><label>Rang</label><Chips v={chips} set={set} k="grade" testid="mj-chip-grade" opts={[["", "Shablondagidek"], ...Object.entries(p.grades).map(([k, g]) => [k, g.name] as [string, string])]} /></div>}
        {["expert", "montaj", "auto"].includes(p.tool) && <div className="mj-opt"><label>Ritm</label><Chips v={chips} set={set} k="pace" testid="mj-chip-pace" opts={Object.entries(p.paces)} /></div>}
        {["expert", "montaj"].includes(p.tool) && <div className="mj-opt"><label>Format</label><Chips v={chips} set={set} k="format" testid="mj-chip-format" opts={[["9:16", "9:16"], ["asis", "Asl holicha"]]} /></div>}
        {["expert", "montaj"].includes(p.tool) && (
          <div className="mj-opt"><label>B-roll</label><Chips v={chips} set={set} k="broll" testid="mj-chip-broll" opts={BROLL} />
            {(chips.broll === "galereya" || chips.broll === "yuklash") && <small className="muted">Galereyadan rasm/videolarni belgilang (yuqorida).</small>}
          </div>
        )}
        {p.tool === "karusel" && (
          <>
            <div className="mj-opt"><label>Janr</label><Chips v={chips} set={set} k="genre" testid="mj-chip-genre" opts={Object.entries(p.genres)} /></div>
            <div className="mj-opt"><label>Rasm</label><Chips v={chips} set={set} k="images" testid="mj-chip-images" opts={[["none", "Rasmsiz"], ["own", "O'z rasmlarim"]]} /></div>
          </>
        )}
      </section>

      {/* Expert shablonlari galereyasi — tanlangan video ustida jonli ko'rinish */}
      {p.tool === "expert" && (
        <section className="st-panel" data-testid="mj-expert-gallery">
          <div className="mj-h"><h3>Expert shablonlari</h3>
            {sel && <button type="button" className="st-btn sm" disabled={busy || p.previewBusy} onClick={() => start(async () => { const r = await requestPreviews({ brandId: p.brand.id, assetId: sel.id, lib: "expert" }); if (r.error) setMsg(r.error); router.refresh(); })} data-testid="mj-make-previews">{p.previewBusy ? "Ko'rinishlar tayyorlanmoqda…" : "Videomda ko'rish"}</button>}
          </div>
          {!sel && <div className="mj-empty">Shablonlarni o&apos;z videongizda ko&apos;rish uchun video tanlang.</div>}
          <div className="mj-tpls">
            {[...p.experts.map((t) => ({ ...t, learned: false })), ...learned(["expert"]).map((t) => ({ id: `mj:${t.id}`, name: t.name, desc: String(t.spec.desc ?? ""), caption: null, grade: "", fx: [], learned: true }))].map((t) => (
              <div key={t.id} className={`mj-tpl ${chips.template === t.id ? "on" : ""}`} data-testid={`mj-tpl-${t.id}`}>
                <div className="mj-tv" style={{ backgroundImage: thumbOf(sel) ? `url('${thumbOf(sel)}')` : undefined, filter: t.grade && p.grades[t.grade] ? p.grades[t.grade].css : undefined }}>
                  {p.previews[t.id] ? <video src={`/media/${p.previews[t.id]}`} autoPlay muted loop playsInline preload="metadata" data-testid="mj-tpl-video" /> : t.caption ? <CapLine s={t.caption} text={t.name} /> : null}
                  {t.learned && <span className="st-tag mj-badge">o&apos;rganilgan</span>}
                </div>
                <b>{t.name}</b><small>{t.desc}</small>
                <div className="mj-row">
                  <button type="button" className="st-btn sm" onClick={() => set("template", t.id)}>Tanlash</button>
                  <button type="button" className="st-btn sm pri" disabled={busy || !sel} onClick={() => run(t.id)} data-testid={`mj-apply-${t.id}`}>Videomga qo&apos;llash</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Montaj: o'rganilgan uslublar */}
      {p.tool === "montaj" && (
        <section className="st-panel" data-testid="mj-montaj-styles">
          <h3>Montaj uslublari</h3>
          {learned(["montaj", "uslub"]).length === 0 ? (
            <div className="mj-empty">Hali o&apos;rganilgan montaj uslubi yo&apos;q. <Link href={`/studio/uslub?brand=${p.brand.slug}`}>Uslub o&apos;rgatish</Link> bo&apos;limida namuna bering.</div>
          ) : (
            <div className="mj-chips">{learned(["montaj", "uslub"]).map((t) => <button type="button" key={t.id} className={chips.template === `mj:${t.id}` ? "on" : ""} onClick={() => set("template", `mj:${t.id}`)} data-testid={`mj-style-${t.id}`}>{t.name}</button>)}</div>
          )}
        </section>
      )}

      {/* Caption galereyasi + o'z uslubi */}
      {["caption", "expert", "montaj"].includes(p.tool) && (
        <section className="st-panel" data-testid="mj-caption-gallery">
          <div className="mj-h"><h3>Caption uslublari</h3><button type="button" className="st-btn sm" onClick={() => setEdit({ ...(capSpec ?? p.captions[0]), id: "", name: "", tid: null })} data-testid="mj-cap-new">+ O&apos;z uslubim</button></div>
          <div className="mj-caps">
            {allCaps.map((c) => (
              <button type="button" key={c.id} className={`mj-capcard ${chips.caption === c.id ? "on" : ""}`} onClick={() => set("caption", c.id)} data-testid={`mj-cap-${c.id}`}>
                <div className="mj-tv sm" style={{ backgroundImage: thumbOf(sel) ? `url('${thumbOf(sel)}')` : undefined }}>
                  <CapLine s={c} text={c.name} pos={String(chips.capPos || "")} transparent={!!chips.transparent} accent={chips.brandColors ? p.brand.accent : null} />
                </div>
                <span>{c.name}{c.custom ? " ·" : ""}</span>
                {c.custom && <span className="mj-ed" role="button" tabIndex={0} onClick={(e) => { e.stopPropagation(); setEdit({ ...c, tid: Number(c.id.slice(3)) }); }} data-testid={`mj-cap-edit-${c.id}`}>tahrirlash</span>}
              </button>
            ))}
          </div>
          {edit && (
            <div className="mj-editor" data-testid="mj-cap-editor">
              <div className="mj-tv" style={{ backgroundImage: thumbOf(sel) ? `url('${thumbOf(sel)}')` : undefined }}><CapLine s={edit} text={edit.name || "O‘zbek g‘oya"} /></div>
              <div className="mj-form">
                <label>Nom<input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} data-testid="mj-cap-name" /></label>
                <label>Shrift<select className="input" value={edit.font} onChange={(e) => setEdit({ ...edit, font: e.target.value })} data-testid="mj-cap-font">{p.fonts.map((f) => <option key={f.name} value={f.name}>{f.name} — {f.cat}</option>)}</select></label>
                <label>O&apos;lcham<input type="range" min={40} max={130} value={edit.size} onChange={(e) => setEdit({ ...edit, size: Number(e.target.value) })} /></label>
                <label>So&apos;z soni<input type="range" min={1} max={8} value={edit.words} onChange={(e) => setEdit({ ...edit, words: Number(e.target.value) })} /></label>
                <label>Matn rangi<input type="color" value={edit.color} onChange={(e) => setEdit({ ...edit, color: e.target.value })} /></label>
                <label>Faol so&apos;z<input type="color" value={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.value })} data-testid="mj-cap-active" /></label>
                <label className="mj-tg"><input type="checkbox" checked={edit.box} onChange={(e) => setEdit({ ...edit, box: e.target.checked })} data-testid="mj-cap-box" /> Plashka</label>
                <label>Plashka rangi<input type="color" value={edit.box_color} onChange={(e) => setEdit({ ...edit, box_color: e.target.value })} /></label>
                <label>Shaffoflik<input type="range" min={0} max={100} value={Math.round(edit.box_opacity * 100)} onChange={(e) => setEdit({ ...edit, box_opacity: Number(e.target.value) / 100 })} /></label>
                <label className="mj-tg"><input type="checkbox" checked={edit.upper} onChange={(e) => setEdit({ ...edit, upper: e.target.checked })} /> Katta harf</label>
                <label className="mj-tg"><input type="checkbox" checked={edit.karaoke} onChange={(e) => setEdit({ ...edit, karaoke: e.target.checked })} /> Karaoke</label>
                <label>Joyi<select className="input" value={edit.pos} onChange={(e) => setEdit({ ...edit, pos: e.target.value as CapSpec["pos"] })}>{POS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                <div className="mj-row">
                  <button type="button" className="st-btn sm pri" disabled={busy} onClick={() => start(async () => { const r = await saveCaptionTemplate({ brandId: p.brand.id, id: edit.tid ?? null, name: edit.name, spec: edit as unknown as Record<string, unknown> }); if (r.error) setMsg(r.error); else { setEdit(null); set("caption", `mj:${r.id}`); router.refresh(); } })} data-testid="mj-cap-save">Saqlash</button>
                  {edit.tid ? <button type="button" className="st-btn sm" onClick={() => start(async () => { await deleteMjTemplate(edit.tid!); setEdit(null); set("caption", "bold"); router.refresh(); })}>O&apos;chirish</button> : null}
                  <button type="button" className="st-btn sm" onClick={() => setEdit(null)}>Bekor qilish</button>
                </div>
              </div>
            </div>
          )}
          <details className="mj-fonts" data-testid="mj-fonts"><summary>Shriftlar banki ({p.fonts.length})</summary>
            <div className="mj-fgrid">{p.fonts.map((f) => <div key={f.name}><b style={{ fontFamily: `'${f.name}'` }}>O‘zbek g‘oya</b><small>{f.name} · {f.desc}</small></div>)}</div>
          </details>
        </section>
      )}

      {/* Karusel uslublari */}
      {p.tool === "karusel" && (
        <section className="st-panel" data-testid="mj-karusel-gallery">
          <h3>Karusel uslublari</h3>
          <div className="mj-kar">
            {[...p.carousels, ...learned(["karusel"]).map((t) => ({ id: `mj:${t.id}`, name: t.name, ...(t.spec as Partial<CarouselStyle>) }) as CarouselStyle)].map((s) => (
              <button type="button" key={s.id} className={`mj-ks ${chips.template === s.id ? "on" : ""}`} onClick={() => set("template", s.id)} data-testid={`mj-kar-${s.id}`} style={{ background: s.bg, color: s.tx, borderColor: s.line }}>
                <b style={{ fontFamily: `'${s.head}'`, color: s.acc }}>{s.name}</b>
                <small style={{ color: s.mut }}>{p.genres[String(chips.genre)]}</small>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="mj-go">
        {msg && <div className="mj-msg" data-testid="mj-msg">{msg}</div>}
        <button type="button" className="st-btn pri" disabled={busy || (needVideo && !p.selected) || (p.tool === "auto" && !multi.some((id) => vids.some((v) => v.id === id)))} onClick={() => run()} data-testid="mj-run">
          {p.tool === "auto" ? "Bitta video qilish" : p.tool === "motion" ? "Motion video yaratish" : p.tool === "karusel" ? "Karusel yaratish" : "Videomga qo'llash"}
        </button>
      </div>

      {/* Natijalar */}
      <section className="st-panel" data-testid="mj-jobs">
        <h3>Natijalar</h3>
        {p.jobs.length === 0 && <div className="mj-empty">Hali ish yo&apos;q.</div>}
        {p.jobs.map((j) => <JobCard key={j.id} j={j} busy={busy} start={start} refresh={() => router.refresh()} setMsg={setMsg} />)}
      </section>
    </div>
  );
}

function Chips({ v, set, k, opts, testid }: { v: Record<string, string | boolean>; set: (k: string, x: string) => void; k: string; opts: [string, string][]; testid: string }) {
  return (
    <div className="mj-chips" data-testid={testid}>
      {opts.map(([x, l]) => <button type="button" key={x} className={v[k] === x ? "on" : ""} onClick={() => set(k, x)} data-v={x}>{l}</button>)}
    </div>
  );
}

function JobCard({ j, busy, start, refresh, setMsg }: { j: JobV; busy: boolean; start: (f: () => Promise<void>) => void; refresh: () => void; setMsg: (s: string | null) => void }) {
  const [play, setPlay] = useState(false);
  const qa = j.qa as Record<string, unknown> | null;
  const tool = TOOLS.find((t) => t[0] === j.tool)?.[1] ?? j.tool;
  return (
    <div className={`mj-job st-${j.status}`} data-testid={`mj-job-${j.id}`} data-status={j.status}>
      <div className="mj-jv">
        {j.mp4 ? (
          play ? <video src={`/media/${j.preview ?? j.mp4}`} poster={j.poster ? `/media/${j.poster}` : undefined} controls autoPlay playsInline preload="metadata" data-testid="mj-job-video" />
            : <button type="button" className="mj-poster" style={j.poster ? { backgroundImage: `url('/media/${j.poster}')` } : undefined} onClick={() => setPlay(true)} data-testid="mj-job-play" aria-label="Ko'rish">▶</button>
        ) : j.poster ? <div className="mj-poster" style={{ backgroundImage: `url('/media/${j.poster}')` }} /> : <div className="mj-poster" />}
      </div>
      <div className="mj-jb">
        <div className="mj-row"><span className="st-tag">{tool}</span><b>{j.title}</b><span className={`st-tag mj-s-${j.status}`} data-testid="mj-job-status">{ST[j.status] ?? j.status}</span></div>
        {(j.status === "running" || j.status === "queued") && <div className="mj-bar"><i style={{ width: `${Math.max(3, j.progress)}%` }} /><small>{j.stage}</small></div>}
        {j.error && <div className="mj-err">{j.error}</div>}
        {j.note && <div className="muted small">{j.note}</div>}
        {qa && (
          <div className="mj-qa" data-testid="mj-qa">
            {qa.contact_sheet ? <a href={`/media/${qa.contact_sheet}`} target="_blank" rel="noreferrer"><img src={`/media/${qa.contact_sheet}`} alt="" /></a> : null}
            <ul>
              {qa.lufs !== undefined && qa.lufs !== null && <li>Ovoz balandligi: <b>{String(qa.lufs)} LUFS</b></li>}
              {Array.isArray(qa.long_pauses) && <li>Uzun pauzalar: <b>{qa.long_pauses.length}</b></li>}
              {qa.duplicates !== undefined && <li>Takroriy dubllar olib tashlandi: <b>{String(qa.duplicates)}</b></li>}
              {qa.fx !== undefined && <li>FX: <b>{String(qa.fx)}</b> · B-roll: <b>{String(qa.broll ?? 0)}</b> · zoom: <b>{String(qa.zooms ?? 0)}</b></li>}
              {qa.speech_note ? <li className="mj-warn">{String(qa.speech_note)}</li> : null}
            </ul>
          </div>
        )}
        <div className="mj-row">
          {j.status === "awaiting_plan" && <button type="button" className="st-btn sm pri" disabled={busy} onClick={() => start(async () => { const r = await approveMjPlan(j.id); if (r.error) setMsg(r.error); refresh(); })} data-testid="mj-approve">Rejani tasdiqlash</button>}
          {j.itemId && <Link className="st-btn sm" href={`/kontent/${j.itemId}`}>Kontentni ochish</Link>}
          {j.mp4 && <a className="st-btn sm" href={`/media/${j.mp4}`} download data-testid="mj-download">MP4 yuklab olish</a>}
          {j.status === "failed" && <button type="button" className="st-btn sm" onClick={() => start(async () => { await retryMjJob(j.id); refresh(); })}>Qayta urinish</button>}
          <button type="button" className="st-btn sm" onClick={() => start(async () => { await deleteMjJob(j.id); refresh(); })}>O&apos;chirish</button>
        </div>
      </div>
    </div>
  );
}
