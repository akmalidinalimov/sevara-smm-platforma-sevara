"use client";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createContent } from "../../actions";

type B = { id: number; slug: string; name: string; color: string; products: { id: number; name: string }[] };

const FORMATS = [
  { v: "carousel", l: "Karusel", on: true },
  { v: "post", l: "Post", on: true },
  { v: "reels", l: "Reels", on: true },
  { v: "stories", l: "Stories", on: true },
];

/** Dashboard "Nima yaratamiz?" matnidan format (F47) */
function guessFormat(t: string) {
  const s = t.toLowerCase();
  if (/reels|rils|video|ролик/.test(s)) return "reels";
  if (/stor(y|ies|is)|сторис/.test(s)) return "stories";
  if (/karusel|carousel|карусел/.test(s)) return "carousel";
  if (/\bpost\b|пост/.test(s)) return "post";
  return "carousel";
}

export default function CreateForm({ brands, initialTopic = "", initialBrand }: { brands: B[]; initialTopic?: string; initialBrand?: string }) {
  const [brandId, setBrandId] = useState(brands.find((b) => b.slug === initialBrand)?.id ?? brands[0]?.id ?? 0);
  const [format, setFormat] = useState(() => guessFormat(initialTopic));
  const [state, action, pending] = useActionState(createContent, null);
  const router = useRouter();
  const brand = brands.find((b) => b.id === brandId);

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  return (
    <form action={action} className="card grid" style={{ alignContent: "start" }}>
      <input type="hidden" name="brandId" value={brandId} />
      <input type="hidden" name="format" value={format} />
      <div className="field">
        <label>Brend</label>
        <div className="chips">
          {brands.map((b) => (
            <button type="button" key={b.id} className={`chip ${b.id === brandId ? "on" : ""}`} onClick={() => setBrandId(b.id)}>
              <span className="dot" style={{ background: b.color }} />
              {b.name}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>Format</label>
        <div className="chips">
          {FORMATS.map((f) => (
            <button
              type="button"
              key={f.v}
              disabled={!f.on}
              title={f.on ? "" : "Keyingi bosqichda"}
              className={`chip ${format === f.v ? "on" : ""} ${f.on ? "" : "dis"}`}
              onClick={() => f.on && setFormat(f.v)}
            >
              {f.l}
              {!f.on && <span className="small muted">· tez orada</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label htmlFor="topic">Mavzu yoki g&apos;oya</label>
        <textarea
          className="input"
          id="topic"
          name="topic"
          required
          minLength={3}
          maxLength={2000}
          defaultValue={initialTopic}
          autoFocus={!!initialTopic}
          placeholder="Masalan: qishda quruq soch — 5 ta oddiy odat"
        />
      </div>
      <div className="row" style={{ alignItems: "end" }}>
        {format === "carousel" && (
          <div className="field" style={{ width: 150 }}>
            <label htmlFor="slides">Slaydlar soni</label>
            <input className="input" id="slides" name="slides" type="number" min={3} max={10} placeholder="5–8 (agent)" />
          </div>
        )}
        {format === "stories" && (
          <div className="field" style={{ width: 150 }}>
            <label htmlFor="slides">Kadrlar soni</label>
            <input className="input" id="slides" name="slides" type="number" min={1} max={6} placeholder="3–5 (agent)" />
          </div>
        )}
        {format === "reels" && (
          <>
            <div className="field" style={{ width: 210 }}>
              <label htmlFor="production">Ishlab chiqarish</label>
              <select className="input" id="production" name="production" defaultValue="motion">
                <option value="motion">Motion video (platforma yasaydi)</option>
                <option value="filmed">Suratga olinadi (faqat ssenariy)</option>
              </select>
            </div>
            <div className="field" style={{ width: 150 }}>
              <label htmlFor="durationS">Davomiylik, s</label>
              <input className="input" id="durationS" name="durationS" type="number" min={15} max={90} defaultValue={30} />
            </div>
          </>
        )}
        {brand && brand.products.length > 0 && (
          <div className="field" style={{ flex: 1, minWidth: 200 }}>
            <label htmlFor="productId">Mahsulot (ixtiyoriy)</label>
            <select className="input" id="productId" name="productId" defaultValue="">
              <option value="">— mahsulotsiz —</option>
              {brand.products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>
      {state?.error && <div className="err">{state.error}</div>}
      <div className="row">
        <button className="btn" disabled={pending || !brandId}>{pending ? "Yuborilmoqda…" : "✨ Yaratish"}</button>
        <span className="muted small">{format === "reels" ? "Avval ssenariy tayyorlanadi — siz tasdiqlaganingizdan keyin video yasaladi." : "Odatda 4–8 daqiqada tayyor bo'ladi."}</span>
      </div>
    </form>
  );
}
