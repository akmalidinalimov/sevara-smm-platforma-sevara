"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ProductView } from "@/lib/products";
import { createProductAd, deleteProduct, updateProduct } from "@/app/actions";

export default function Products({ brandId, initial }: { brandId: number; initial: ProductView[] }) {
  const [list, setList] = useState(initial);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);
  const form = useRef<HTMLFormElement>(null);

  const reload = async () => {
    const r = await fetch(`/api/brands/${brandId}/products`, { cache: "no-store" });
    if (r.ok) setList(await r.json());
  };
  const working = list.some((p) => p.status === "processing");
  useEffect(() => {
    if (!working) return;
    const t = setTimeout(reload, 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, working]);

  return (
    <div className="grid">
      <form
        ref={form}
        className="card grid"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr("");
          setBusy(true);
          const r = await fetch(`/api/brands/${brandId}/products`, { method: "POST", body: new FormData(e.currentTarget) });
          const j = await r.json().catch(() => ({ error: "Yuklashda xato" }));
          setBusy(false);
          if (!r.ok || j.error) return setErr(j.error ?? "Yuklashda xato");
          form.current?.reset();
          setCount(0);
          await reload();
        }}
      >
        <div className="field">
          <label htmlFor="files">Mahsulot rasmlari (istalgan fon)</label>
          <input id="files" name="files" type="file" accept="image/jpeg,image/png,image/webp" multiple required className="input" onChange={(e) => setCount(e.target.files?.length ?? 0)} />
        </div>
        {count <= 1 && (
          <details>
            <summary className="small" style={{ cursor: "pointer", fontWeight: 600 }}>Qo&apos;shimcha ma&apos;lumot (ixtiyoriy)</summary>
            <div className="grid" style={{ marginTop: 10 }}>
              <div className="row">
                <input className="input" name="name" placeholder="Nomi — bo'sh qolsa AI yorliqdan o'qiydi" style={{ flex: 2, minWidth: 220 }} />
                <input className="input" name="category" placeholder="Turkum" style={{ flex: 1, minWidth: 140 }} />
              </div>
              <textarea className="input" name="ownerText" placeholder="Tavsif, ishlatish usuli (sizning so'zingiz birinchi o'rinda)" />
              <input className="input" name="pageUrl" placeholder="Mahsulot sahifasi havolasi (https://…)" />
            </div>
          </details>
        )}
        {err && <div className="err">{err}</div>}
        <div className="row">
          <button className="btn" disabled={busy}>{busy ? "Yuklanmoqda…" : count > 1 ? `⬆ ${count} ta rasmni yuklash` : "⬆ Yuklash"}</button>
          <span className="muted small">JPG, PNG, WEBP · 15 MB gacha · bir martada 20 tagacha</span>
        </div>
      </form>

      {list.length === 0 && <div className="card muted">Hali mahsulot yo&apos;q.</div>}
      <div className="grid">
        {list.map((p) => <Card key={p.id} p={p} onChange={reload} />)}
      </div>
    </div>
  );
}

function Card({ p, onChange }: { p: ProductView; onChange: () => void }) {
  const router = useRouter();
  const [answer, setAnswer] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [pending, setPending] = useState(false);
  const img = p.img4x5 ?? p.orig;

  const ad = async (format: "carousel" | "reels") => {
    setPending(true);
    const r = await createProductAd(p.id, format);
    setPending(false);
    if (r?.error) return setMsg(r.error);
    if (r?.itemId) router.push(`/kontent/${r.itemId}`);
  };

  return (
    <div className="card product">
      <div className="pimgs">
        {img && <a href={`/media/${img}`} target="_blank"><img src={`/media/${img}`} alt={p.name} /></a>}
        {p.img1x1 && <a href={`/media/${p.img1x1}`} target="_blank"><img src={`/media/${p.img1x1}`} alt="" className="sq" /></a>}
        {p.cut && <a href={`/media/${p.cut}`} target="_blank" className="cut"><img src={`/media/${p.cut}`} alt="" /></a>}
      </div>
      <div className="grid" style={{ alignContent: "start", gap: 10 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <b style={{ fontSize: 17 }}>{p.status === "processing" && !p.name ? "AI nomni aniqlayapti…" : p.name || "Nomsiz"}</b>
          {p.status === "processing" && <span className="badge run">Ishlayapti · {p.run?.progress ?? 0}%</span>}
          {p.status === "ready" && <span className="badge ok">Tayyor</span>}
          {p.status === "needs_info" && <span className="badge warn">Ma&apos;lumot kerak</span>}
          {p.status === "failed" && <span className="badge bad">Xato</span>}
        </div>
        {p.status === "processing" && (
          <>
            <div className="bar"><i style={{ width: `${Math.max(3, p.run?.progress ?? 0)}%` }} /></div>
            <span className="muted small">{p.run?.stage ?? "navbatda"}</span>
          </>
        )}
        {p.nameSource === "label" && p.labelText && <span className="muted small">Yorliqdan o&apos;qildi: «{p.labelText}»</span>}
        {p.category && <span className="muted small">Turkum: {p.category}</span>}
        {p.description && <div>{p.description}</div>}
        {p.usage && <div className="small"><b>Ishlatish:</b> {p.usage}</div>}
        {p.facts.length > 0 && (
          <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
            {p.facts.map((f, i) => (
              <li key={i}>{f.text} {f.source_url && <a href={f.source_url} target="_blank" rel="noreferrer" style={{ color: "var(--accent2)" }}>[manba]</a>}</li>
            ))}
          </ul>
        )}
        {p.status === "needs_info" && p.question && (
          <div className="issue major grid" style={{ gap: 8 }}>
            <b>{p.question}</b>
            {!p.name && <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Mahsulot nomi" />}
            <textarea className="input" style={{ minHeight: 60 }} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Javobingiz (tavsif, havola yoki izoh)" />
            <div>
              <button
                className="btn"
                disabled={pending || (!answer.trim() && !name.trim())}
                onClick={async () => {
                  setPending(true);
                  const r = await updateProduct(p.id, { name, answer, ownerText: answer ? [p.ownerText, answer].filter(Boolean).join("\n") : undefined });
                  setPending(false);
                  if (r?.error) return setMsg(r.error);
                  setAnswer("");
                  onChange();
                }}
              >
                Javob berish
              </button>
            </div>
          </div>
        )}
        {p.status === "failed" && <div className="err">{p.error}</div>}
        {p.adAngles.length > 0 && p.status === "ready" && (
          <div className="small muted"><b>Reklama g&apos;oyalari:</b> {p.adAngles.join(" · ")}</div>
        )}
        {msg && <div className="err">{msg}</div>}
        <div className="row">
          {p.status === "ready" && (
            <>
              <button className="btn" disabled={pending} onClick={() => ad("carousel")}>Reklama karusel</button>
              <button className="btn" disabled={pending} onClick={() => ad("reels")}>Reklama reels</button>
            </>
          )}
          {(p.status === "ready" || p.status === "failed" || p.status === "needs_info") && (
            <button className="btn ghost" disabled={pending} onClick={async () => { await updateProduct(p.id, {}); onChange(); }}>
              Qayta tekshirish
            </button>
          )}
          {p.status !== "processing" && (
            <button
              className="btn ghost"
              onClick={async () => {
                if (!confirm(`«${p.name || "Nomsiz"}» mahsulotini o'chirasizmi?`)) return;
                await deleteProduct(p.id);
                onChange();
              }}
            >
              O&apos;chirish
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
