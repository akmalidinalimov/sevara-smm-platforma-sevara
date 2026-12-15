"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createMontage, createStyleRef, deleteStyleRef, retryStyleRef } from "@/app/montage-actions";

type Brand = { id: number; name: string; slug: string };
export type RefRow = {
  id: number;
  brandId: number;
  brandName: string;
  name: string;
  section: string;
  status: string;
  error: string | null;
  sourceUrl: string | null;
  frames: string[];
  stats: Record<string, number | boolean | null>;
  card: Record<string, unknown>;
};

/** Katta faylni oqim bilan yuklash (XHR — foiz ko'rinadi) */
function upload(file: File, onPct: (p: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", `/api/montaj/upload?name=${encodeURIComponent(file.name)}`);
    x.upload.onprogress = (e) => e.lengthComputable && onPct(Math.round((e.loaded / e.total) * 100));
    x.onload = () => {
      try {
        const j = JSON.parse(x.responseText);
        if (x.status === 200 && j.token) resolve(j.token);
        else reject(new Error(j.error ?? "Yuklashda xato"));
      } catch {
        reject(new Error("Yuklashda xato"));
      }
    };
    x.onerror = () => reject(new Error("Tarmoq xatosi — qayta urinib ko'ring"));
    x.send(file);
  });
}

const statusText: Record<string, [string, string]> = {
  processing: ["run", "Tahlil qilinmoqda…"],
  ready: ["ok", "Tayyor"],
  failed: ["bad", "Xato"],
  needs_upload: ["warn", "MP4 kerak"],
};

export function NewMontage({ section, brands, refs, initialBrand }: { section: "style" | "expert"; brands: Brand[]; refs: RefRow[]; initialBrand?: string }) {
  const router = useRouter();
  const [brandId, setBrandId] = useState<number>(brands.find((b) => b.slug === initialBrand)?.id ?? brands[0]?.id ?? 0);
  const [title, setTitle] = useState("");
  const [instruction, setInstruction] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [music, setMusic] = useState<File | null>(null);
  const [styleRefId, setStyleRefId] = useState<number | "">("");
  const [maxD, setMaxD] = useState("");
  const [pct, setPct] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = refs.filter((r) => r.brandId === brandId && r.status === "ready");

  return (
    <form
      className="card grid"
      data-testid="new-montage"
      onSubmit={async (e) => {
        e.preventDefault();
        setErr("");
        if (!file) return setErr("O'z videongizni tanlang");
        if (section === "style" && !styleRefId) return setErr(ready.length ? "Uslubni tanlang" : "Avval pastda namuna video qo'shing — uslub kartasi tayyor bo'lsin");
        setBusy(true);
        try {
          const token = await upload(file, (p) => setPct(p));
          const musicToken = music ? await upload(music, () => {}) : null;
          const r = await createMontage({ brandId, section: section === "expert" ? "expert" : "montage", title, instruction, token, styleRefId: styleRefId || null, musicToken, maxDuration: maxD ? Number(maxD) : null });
          if (r.error) throw new Error(r.error);
          router.push(`/kontent/${r.id}`);
        } catch (x) {
          setErr(x instanceof Error ? x.message : String(x));
          setBusy(false);
          setPct(null);
        }
      }}
    >
      <b>{section === "expert" ? "Yangi ekspert video" : "Yangi montaj"}</b>
      <label className="small">Brend
        <select className="input" value={brandId} onChange={(e) => { setBrandId(Number(e.target.value)); setStyleRefId(""); }}>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </label>
      <label className="small">{section === "expert" ? "Ekspert videosi (xom, telefonda olingan)" : "O'z videongiz (xom material)"}
        <input className="input" type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm" data-testid="raw-file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      <label className="small">Nomi
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={section === "expert" ? "Masalan: Narxni qanday aytish kerak" : "Masalan: Yangi kolleksiya taqdimoti"} data-testid="montage-title" />
      </label>
      <label className="small">Ko&apos;rsatma (ixtiyoriy)
        <textarea className="input" value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="Nimaga urg'u berilsin, nima kesilsin, CTA qanday bo'lsin" style={{ minHeight: 64 }} />
      </label>
      <label className="small">Uslub {section === "expert" ? "(ixtiyoriy — bo'lmasa ekspert standarti)" : ""}
        <select className="input" value={styleRefId} onChange={(e) => setStyleRefId(e.target.value ? Number(e.target.value) : "")} data-testid="style-select">
          <option value="">{section === "expert" ? "Ekspert standarti" : ready.length ? "— uslubni tanlang —" : "— avval namuna qo'shing —"}</option>
          {ready.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </label>
      <div className="row" style={{ gap: 10 }}>
        <label className="small" style={{ flex: 1 }}>Maks. davomiylik, s (ixtiyoriy)
          <input className="input" type="number" min={10} max={180} value={maxD} onChange={(e) => setMaxD(e.target.value)} placeholder="45" />
        </label>
        <label className="small" style={{ flex: 1 }}>Musiqa (ixtiyoriy)
          <input className="input" type="file" accept="audio/*,.mp3,.m4a,.wav,.aac" onChange={(e) => setMusic(e.target.files?.[0] ?? null)} />
        </label>
      </div>
      {pct !== null && (
        <div>
          <div className="bar"><i style={{ width: `${Math.max(3, pct)}%` }} /></div>
          <div className="muted small">{pct < 100 ? `Yuklanmoqda: ${pct}%` : "Yuklandi, reja tuzilmoqda…"}</div>
        </div>
      )}
      <button className="btn" disabled={busy} data-testid="montage-submit">{busy ? "Kuting…" : "✨ Reja tuzish"}</button>
      <div className="muted small">Avval reja chiqadi: nima kesiladi, subtitr matni, zoom va matn bloklari. Tasdiqlaganingizdan keyin MP4 tayyorlanadi.</div>
      {err && <div className="err">{err}</div>}
    </form>
  );
}

export function StyleLibrary({ section, brands, refs }: { section: "style" | "expert"; brands: Brand[]; refs: RefRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [brandId, setBrandId] = useState<number>(brands[0]?.id ?? 0);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const processing = refs.some((r) => r.status === "processing");
  useEffect(() => {
    if (!processing) return;
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [processing, router]);

  return (
    <div className="card grid" data-testid="style-library">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <b>Namuna uslublar ({refs.length})</b>
        <button type="button" className="btn ghost" onClick={() => setOpen(!open)} data-testid="add-style">{open ? "Yopish" : "+ Namuna qo'shish"}</button>
      </div>
      {open && (
        <form
          className="grid"
          style={{ gap: 8 }}
          onSubmit={async (e) => {
            e.preventDefault();
            setErr("");
            if (!file && !url.trim()) return setErr("Videoni yuklang yoki havolani qo'ying");
            setBusy(true);
            try {
              const token = file ? await upload(file, setPct) : undefined;
              const r = await createStyleRef({ brandId, name, section, token, url: url.trim() || undefined });
              if (r.error) throw new Error(r.error);
              setOpen(false);
              setName(""); setUrl(""); setFile(null); setPct(null);
              router.refresh();
            } catch (x) {
              setErr(x instanceof Error ? x.message : String(x));
            }
            setBusy(false);
          }}
        >
          <select className="input" value={brandId} onChange={(e) => setBrandId(Number(e.target.value))}>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nomi: masalan «Mijoz yoqtirgan reels»" data-testid="style-name" />
          <label className="small">Namuna video (MP4 — asosiy yo&apos;l)
            <input className="input" type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} data-testid="style-file" />
          </label>
          <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yoki havola (Instagram ko'pincha bloklaydi — MP4 ishonchliroq)" />
          {pct !== null && <div className="bar"><i style={{ width: `${Math.max(3, pct)}%` }} /></div>}
          <button className="btn" disabled={busy} data-testid="style-submit">{busy ? "Yuklanmoqda…" : "Uslubni olish"}</button>
          {err && <div className="err">{err}</div>}
        </form>
      )}
      {refs.length === 0 && <div className="muted small">Hali namuna yo&apos;q. Mijozga yoqqan videoni yuklang — Claude uning uslub kartasini tuzadi.</div>}
      {refs.map((r) => <StyleCard key={r.id} r={r} onChange={() => router.refresh()} />)}
    </div>
  );
}

function StyleCard({ r, onChange }: { r: RefRow; onChange: () => void }) {
  const [st, label] = statusText[r.status] ?? ["", r.status];
  const c = r.card as {
    summary?: string;
    caption?: { font?: string; animation?: string; max_words?: number; highlight?: string; position?: string; uppercase?: boolean };
    pace?: { cuts_per_10s?: number; avg_shot_s?: number };
    zoom?: { every_s?: number };
    energy?: string;
    do?: string[];
    dont?: string[];
  };
  const [err, setErr] = useState("");
  return (
    <div className="issue" data-testid="style-card" style={{ display: "grid", gap: 6 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span><b>{r.name}</b> <span className="muted small">· {r.brandName}</span></span>
        <span className={`badge ${st}`}>{label}</span>
      </div>
      {r.frames.length > 0 && (
        <div className="row" style={{ gap: 4, overflowX: "auto" }}>
          {r.frames.slice(0, 6).map((f) => <img key={f} src={`/media/${f}`} alt="" style={{ height: 96, borderRadius: 6 }} />)}
        </div>
      )}
      {r.status === "ready" && (
        <>
          {c.summary && <div className="small">{c.summary}</div>}
          <div className="row small" style={{ gap: 6, flexWrap: "wrap" }}>
            {c.caption?.font && <span className="pill">Shrift: {c.caption.font}</span>}
            {c.caption?.animation && <span className="pill">Subtitr: {c.caption.animation}, {c.caption.max_words} so&apos;z</span>}
            {c.caption?.highlight && <span className="pill"><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: c.caption.highlight, marginRight: 4 }} />ajratish</span>}
            {c.pace?.cuts_per_10s !== undefined && <span className="pill">Kesim: {c.pace.cuts_per_10s}/10 s</span>}
            {c.zoom?.every_s ? <span className="pill">Zoom: har {c.zoom.every_s} s</span> : null}
            {c.energy && <span className="pill">Energiya: {c.energy}</span>}
          </div>
          {(c.do?.length ?? 0) > 0 && <div className="small"><b>Qilinadi:</b> {c.do!.join(" · ")}</div>}
        </>
      )}
      {r.error && <div className="small err">{r.error}</div>}
      <div className="row" style={{ gap: 6 }}>
        {(r.status === "failed" || r.status === "needs_upload") && (
          <label className="btn ghost" style={{ padding: "5px 10px", cursor: "pointer" }}>
            MP4 yuklash
            <input type="file" hidden accept="video/*,.mp4,.mov" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const token = await upload(f, () => {});
                const x = await retryStyleRef(r.id, token);
                if (x.error) setErr(x.error); else onChange();
              } catch (x) { setErr(x instanceof Error ? x.message : String(x)); }
            }} />
          </label>
        )}
        {r.status === "failed" && <button type="button" className="btn ghost" style={{ padding: "5px 10px" }} onClick={async () => { const x = await retryStyleRef(r.id); if (x.error) setErr(x.error); else onChange(); }}>Qayta tahlil</button>}
        {r.status !== "processing" && (
          <button type="button" className="btn ghost" style={{ padding: "5px 10px" }} onClick={async () => { if (confirm(`«${r.name}» namunasini o'chirasizmi?`)) { await deleteStyleRef(r.id); onChange(); } }}>O&apos;chirish</button>
        )}
      </div>
      {err && <div className="small err">{err}</div>}
    </div>
  );
}
