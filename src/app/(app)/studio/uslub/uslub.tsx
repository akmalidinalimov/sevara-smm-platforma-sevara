"use client";
/** v2.7-port P3: Uslub o'rgatish — namuna yuklash, kadr-kadr dosye, savol-javob, o'rganilgan uslublar ro'yxati */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { answerSample, createSample, deleteMjTemplate, deleteSample, retrySample } from "@/app/montaj-center-actions";

type Kind = { id: string; n: string; d: string; lib: string };
type Q = { id: string; q: string; options: string[] };
type Sample = { id: number; kind: string; title: string; note: string; url: string | null; status: string; error: string | null; dossier: { metrics?: Record<string, unknown>; frames?: string[] }; analysis: Record<string, unknown>; answers: Record<string, string>; templateId: number | null };
type Props = {
  brand: { id: number; slug: string; name: string }; brands: { slug: string; name: string }[]; kinds: Kind[];
  counts: { templates: number; samples: number; by: { kind: string; name: string; templates: number; samples: number }[] };
  assets: { id: number; kind: string; name: string; thumb: string | null }[];
  samples: Sample[]; learned: { id: number; kind: string; name: string; skill: string | null; createdAt: string }[];
};
const ST: Record<string, string> = { queued: "Navbatda", measuring: "O'lchanmoqda", asking: "Savollaringizga javob bering", finalizing: "Shablon yozilmoqda", learned: "O'rganildi", failed: "Xato", needs_upload: "Fayl kerak" };

export default function Uslub(p: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [kind, setKind] = useState("expert");
  const [note, setNote] = useState("");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [up, setUp] = useState<string | null>(null);
  const running = p.samples.some((s) => ["queued", "measuring", "finalizing"].includes(s.status));
  useEffect(() => { if (!running) return; const t = setInterval(() => router.refresh(), 3000); return () => clearInterval(t); }, [running, router]);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const ids: number[] = [];
    for (const f of Array.from(files)) {
      setUp(`${f.name} yuklanmoqda…`);
      const r = await fetch(`/api/montaj/asset?brand=${p.brand.id}&name=${encodeURIComponent(f.name)}`, { method: "PUT", body: f });
      const j = await r.json().catch(() => ({ error: "Yuklashda xato" }));
      if (!r.ok || j.error) { setUp(null); setMsg(j.error ?? "Yuklashda xato"); return; }
      ids.push(j.asset.id);
    }
    setUp(null);
    setPicked((x) => [...x, ...ids]);
    router.refresh();
  }

  return (
    <div className="mj" data-testid="uk-page">
      <div className="st-top">
        <div><small>Namunadan o&apos;rganib, o&apos;z kutubxonangizga shablon qiladi</small><h1>Uslub o&apos;rgatish</h1></div>
        <Link href={`/studio/videomontaj?brand=${p.brand.slug}`} className="st-btn sm">Videomontaj markazi</Link>
      </div>
      {p.brands.length > 1 && <div className="st-seg">{p.brands.map((b) => <Link key={b.slug} href={`/studio/uslub?brand=${b.slug}`} className={b.slug === p.brand.slug ? "on" : ""}>{b.name}</Link>)}</div>}

      <div className="uk-m" data-testid="uk-counts">
        <span className="st-tag"><b data-testid="uk-total-t">{p.counts.templates}</b>&nbsp;shablon</span>
        <span className="st-tag"><b data-testid="uk-total-s">{p.counts.samples}</b>&nbsp;namuna</span>
        {p.counts.by.map((b) => <span key={b.kind} className="st-tag" data-testid={`uk-count-${b.kind}`}>{b.name}: {b.templates} / {b.samples}</span>)}
      </div>

      <section className="st-panel" data-testid="uk-new">
        <h3>Yangi namuna</h3>
        <div className="uk-kinds">{p.kinds.map((k) => <button type="button" key={k.id} className={kind === k.id ? "on" : ""} onClick={() => setKind(k.id)} data-testid={`uk-kind-${k.id}`}><b>{k.n}</b><small>{k.d}</small></button>)}</div>
        <div className="mj-opt"><label>Namuna</label>
          <div className="mj-assets">
            <label className="mj-add"><input type="file" multiple hidden accept="video/*,image/*,.mp4,.mov,.png,.jpg,.jpeg,.webp" onChange={(e) => void upload(e.target.files)} data-testid="uk-upload" /><span>+ Yuklash</span><small>video yoki rasmlar</small></label>
            {p.assets.map((a) => (
              <div key={a.id} className={`mj-asset ${picked.includes(a.id) ? "on" : ""}`} data-testid={`uk-asset-${a.id}`}>
                <button type="button" onClick={() => setPicked((x) => (x.includes(a.id) ? x.filter((y) => y !== a.id) : [...x, a.id]))} style={a.thumb ? { backgroundImage: `url('/media/${a.thumb}')` } : undefined}><span>{a.kind === "video" ? "video" : "rasm"}</span></button>
                <div className="mj-an">{a.name}</div>
              </div>
            ))}
          </div>
        </div>
        {up && <div className="muted small">{up}</div>}
        <div className="mj-opt"><label>Havola</label><input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="ixtiyoriy — https://…" data-testid="uk-url" /></div>
        <div className="mj-opt"><label>Nom</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} data-testid="uk-title" /></div>
        <div className="mj-opt"><label>Izoh</label><textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nimasi yoqdi? «to'liq ko'chir» desangiz — savolsiz" data-testid="uk-note" /></div>
        <div className="mj-go">
          {msg && <div className="mj-msg" data-testid="uk-msg">{msg}</div>}
          <button type="button" className="st-btn pri" disabled={busy || (!picked.length && !url.trim())} data-testid="uk-submit"
            onClick={() => start(async () => { setMsg(null); const r = await createSample({ brandId: p.brand.id, kind, title, note, assets: picked, url }); if (r.error) setMsg(r.error); else { setPicked([]); setNote(""); setTitle(""); setUrl(""); setMsg("Namuna tahlilga yuborildi."); router.refresh(); } })}>O&apos;rganish</button>
        </div>
      </section>

      <section className="st-panel" data-testid="uk-samples">
        <h3>Namunalar</h3>
        {p.samples.length === 0 && <div className="mj-empty">Hali namuna yo&apos;q.</div>}
        {p.samples.map((s) => <SampleCard key={s.id} s={s} kinds={p.kinds} busy={busy} start={start} refresh={() => router.refresh()} setMsg={setMsg} />)}
      </section>

      <section className="st-panel" data-testid="uk-learned">
        <h3>O&apos;rganilgan uslublar</h3>
        {p.learned.length === 0 && <div className="mj-empty">Hali o&apos;rganilgan uslub yo&apos;q.</div>}
        {p.learned.map((t) => (
          <div key={t.id} className="mj-row uk-s" data-testid={`uk-tpl-${t.id}`}>
            <span className="st-tag">{p.kinds.find((k) => k.id === t.kind)?.lib ?? t.kind}</span><b>{t.name}</b><small className="muted">{t.createdAt}{t.skill ? ` · ${t.skill}` : ""}</small>
            <Link className="st-btn sm" href={`/studio/videomontaj?brand=${p.brand.slug}&tool=${t.kind === "caption" ? "caption" : t.kind === "karusel" ? "karusel" : t.kind === "expert" ? "expert" : "montaj"}`}>Ishlatish</Link>
            <button type="button" className="st-btn sm" onClick={() => start(async () => { await deleteMjTemplate(t.id); router.refresh(); })}>O&apos;chirish</button>
          </div>
        ))}
      </section>
    </div>
  );
}

function SampleCard({ s, kinds, busy, start, refresh, setMsg }: { s: Sample; kinds: Kind[]; busy: boolean; start: (f: () => Promise<void>) => void; refresh: () => void; setMsg: (m: string | null) => void }) {
  const a = s.analysis as { name?: string; summary?: string; essence?: string; questions?: Q[]; aspects?: { name?: string; label?: string; value: string }[]; frames?: { t: number; note: string }[]; tips?: string[]; error?: string };
  const [ans, setAns] = useState<Record<string, string>>(s.answers ?? {});
  const [name, setName] = useState(a.name ?? "");
  const m = s.dossier.metrics ?? {};
  const fr = s.dossier.frames ?? [];
  return (
    <div className="uk-s" data-testid={`uk-sample-${s.id}`} data-status={s.status}>
      <div className="mj-row"><span className="st-tag">{kinds.find((k) => k.id === s.kind)?.n ?? s.kind}</span><b>{s.title}</b><span className={`st-tag mj-s-${s.status === "learned" ? "done" : s.status === "failed" || s.status === "needs_upload" ? "failed" : "awaiting_plan"}`} data-testid="uk-status">{ST[s.status] ?? s.status}</span></div>
      {s.error && <div className="mj-err">{s.error}</div>}
      {a.error && <div className="mj-warn small">Claude ishlamadi — qoralama faqat o&apos;lchovlardan.</div>}
      {Object.keys(m).length > 0 && (
        <div className="uk-m" data-testid="uk-metrics">
          {m.duration_s !== undefined && <span className="st-tag">{String(m.duration_s)} s</span>}
          {m.cuts_per_10s !== undefined && <span className="st-tag">{String(m.cuts_per_10s)} kesim / 10 s</span>}
          {m.avg_shot_s !== undefined && <span className="st-tag">shot {String(m.avg_shot_s)} s</span>}
          {Array.isArray(m.palette) && (m.palette as string[]).map((c) => <span key={c} className="st-tag" style={{ background: c, color: "#fff", textShadow: "0 0 2px #000" }}>{c}</span>)}
        </div>
      )}
      {fr.length > 0 && (
        <div className="uk-frames" data-testid="uk-dossier">
          {fr.map((f, i) => <figure key={f}><img src={`/media/${f}`} alt="" /><figcaption>{a.frames?.[i] ? `${a.frames[i].t} s — ${a.frames[i].note}` : ""}</figcaption></figure>)}
        </div>
      )}
      {a.essence && <div><b>Mohiyat:</b> {a.essence}</div>}
      {a.summary && <div className="muted small">{a.summary}</div>}
      {a.aspects?.length ? <div className="uk-m">{a.aspects.map((x, i) => <span key={i} className="st-tag">{x.name ?? x.label}: {x.value}</span>)}</div> : null}
      {s.status === "asking" && (
        <div className="uk-q" data-testid="uk-questions">
          {(a.questions ?? []).map((q) => (
            <div key={q.id}>
              <div><b>{q.q}</b></div>
              <div className="mj-chips">{q.options.map((o) => <button type="button" key={o} className={ans[q.id] === o ? "on" : ""} onClick={() => setAns({ ...ans, [q.id]: o })} data-testid={`uk-opt-${q.id}`}>{o}</button>)}</div>
            </div>
          ))}
          <label className="mj-opt"><span>Nom</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} data-testid="uk-name" /></label>
          <div className="mj-row"><button type="button" className="st-btn pri sm" disabled={busy} data-testid="uk-finalize" onClick={() => start(async () => { const r = await answerSample({ id: s.id, answers: ans, name }); if (r.error) setMsg(r.error); refresh(); })}>Shablon qilish</button></div>
        </div>
      )}
      <div className="mj-row">
        {(s.status === "failed" || s.status === "needs_upload") && <button type="button" className="st-btn sm" onClick={() => start(async () => { await retrySample(s.id); refresh(); })}>Qayta urinish</button>}
        <button type="button" className="st-btn sm" onClick={() => start(async () => { await deleteSample(s.id); refresh(); })}>O&apos;chirish</button>
      </div>
    </div>
  );
}
