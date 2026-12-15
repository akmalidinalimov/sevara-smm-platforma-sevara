"use client";
import { useState } from "react";
import type { ItemView } from "@/lib/items";
import { approveScriptAction } from "@/app/actions";
import { updatePlanCaptions } from "@/app/montage-actions";

type Seg = { start: number; end: number; reason?: string };
type Cap = { start: number; end: number; text: string; emphasis?: string[] };
type Ovl = { start: number; end: number; text: string; style?: string };

const t = (x: number) => `${Math.floor(x / 60)}:${(x % 60).toFixed(1).padStart(4, "0")}`;

/** F54: montaj rejasi — ko'rish, subtitrni tuzatish, tasdiqlash */
export default function MontagePlan({ v, onChange }: { v: ItemView; onChange: (patch: Partial<ItemView>) => void }) {
  const plan = v.script as {
    summary?: string;
    hook_text?: string | null;
    cta_text?: string | null;
    segments: Seg[];
    captions: Cap[];
    zooms?: Seg[];
    overlays?: Ovl[];
    caption_style?: { font?: string; animation?: string; highlight?: string; max_words?: number };
    grade?: { preset?: string };
    music?: { mood?: string } | null;
    duration_s?: number;
    source_duration_s?: number;
    notes?: string;
  };
  const waiting = v.chainState === "awaiting_script";
  const [caps, setCaps] = useState(() => plan.captions.map((c) => c.text));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const dirty = caps.some((c, i) => c !== plan.captions[i]?.text);
  const cut = (plan.source_duration_s ?? 0) - (plan.duration_s ?? 0);

  const save = async () => {
    setSaving(true);
    const r = await updatePlanCaptions(v.id, caps.map((text, i) => ({ i, text })));
    setSaving(false);
    setMsg(r.error ?? "Saqlandi — yangi versiya");
    return !r.error;
  };

  return (
    <details className="card" style={{ marginBottom: 16 }} open={waiting || !v.video} data-testid="montage-plan">
      <summary className="row" style={{ justifyContent: "space-between", marginBottom: 10, cursor: "pointer" }}>
        <b>Montaj rejasi · {plan.duration_s} s{plan.source_duration_s ? ` (xom ${plan.source_duration_s} s, ${cut > 0 ? `${cut.toFixed(1)} s kesildi` : "kesilmadi"})` : ""}</b>
        {waiting && (
          <button
            className="btn"
            data-testid="approve-plan"
            onClick={async (e) => {
              e.preventDefault();
              if (dirty && !(await save())) return;
              await approveScriptAction(v.id);
              onChange({ chainState: "running" });
            }}
          >
            ✓ Rejani tasdiqlash va render
          </button>
        )}
      </summary>
      {waiting && (
        <div className="issue major" style={{ marginBottom: 12 }}>
          Reja tasdiqingizni kutmoqda. Subtitr matnini shu yerda tuzating (Whisper o&apos;zbekchada xato qilishi mumkin), boshqa o&apos;zgarishni pastdagi chatga yozing. Tasdiqlasangiz MP4, matn va QA tayyorlanadi.
        </div>
      )}
      <div className="grid" style={{ gap: 10 }}>
        {plan.summary && <div className="small">{plan.summary}</div>}
        <div className="row small" style={{ gap: 6, flexWrap: "wrap" }}>
          {v.styleRef ? <span className="pill">Uslub: {v.styleRef.name}</span> : <span className="pill">{v.production === "expert" ? "Ekspert standarti" : "Uslubsiz"}</span>}
          {plan.caption_style?.font && <span className="pill">Shrift: {plan.caption_style.font}</span>}
          {plan.caption_style?.animation && <span className="pill">Subtitr: {plan.caption_style.animation}, {plan.caption_style.max_words} so&apos;z</span>}
          <span className="pill">Zoom: {plan.zooms?.length ?? 0}</span>
          <span className="pill">Matn bloklari: {plan.overlays?.length ?? 0}</span>
          {plan.grade?.preset && <span className="pill">Rang: {plan.grade.preset}</span>}
          {plan.music?.mood && <span className="pill">Musiqa: {v.hasMusic ? plan.music.mood : "yuklanmagan"}</span>}
        </div>
        {plan.hook_text && <div className="issue"><b>Hook (0–2.6 s):</b> {plan.hook_text}</div>}
        <div>
          <b className="small">Saqlanadigan bo&apos;laklar ({plan.segments.length})</b>
          <div className="row small" style={{ gap: 6, flexWrap: "wrap", marginTop: 6 }}>
            {plan.segments.map((s, i) => (
              <span key={i} className="pill" title={s.reason}>{t(s.start)}–{t(s.end)}{s.reason ? ` · ${s.reason}` : ""}</span>
            ))}
          </div>
        </div>
        <div>
          <b className="small">Subtitrlar ({plan.captions.length})</b>
          <div className="grid" style={{ gap: 6, marginTop: 6 }}>
            {plan.captions.map((c, i) => (
              <div key={i} className="row" style={{ gap: 8, alignItems: "center" }}>
                <span className="muted small" style={{ width: 92, flex: "none" }}>{t(c.start)}–{t(c.end)}</span>
                {waiting ? (
                  <input className="input" style={{ flex: 1 }} value={caps[i] ?? ""} onChange={(e) => setCaps(caps.map((x, k) => (k === i ? e.target.value : x)))} data-testid="cap-input" />
                ) : (
                  <span className="small" style={{ flex: 1 }}>{c.text}</span>
                )}
                {(c.emphasis?.length ?? 0) > 0 && <span className="muted small">★ {c.emphasis!.join(", ")}</span>}
              </div>
            ))}
            {plan.captions.length === 0 && <div className="muted small">Videoda nutq topilmadi — subtitr yo&apos;q.</div>}
          </div>
          {waiting && dirty && (
            <button className="btn ghost" style={{ marginTop: 8 }} disabled={saving} onClick={save} data-testid="save-caps">{saving ? "Saqlanmoqda…" : "Subtitrni saqlash"}</button>
          )}
          {msg && <div className="muted small">{msg}</div>}
        </div>
        {(plan.overlays?.length ?? 0) > 0 && (
          <div className="small"><b>Matn bloklari:</b> {plan.overlays!.map((o) => `${t(o.start)} «${o.text}»`).join(" · ")}</div>
        )}
        {plan.cta_text && <div className="small"><b>CTA:</b> {plan.cta_text}</div>}
        {plan.notes && <div className="small muted">{plan.notes}</div>}
        {v.rawVideo && (
          <details>
            <summary className="small" style={{ cursor: "pointer", fontWeight: 600 }}>Xom videoni ko&apos;rish</summary>
            <video src={`/media/${v.rawVideo}`} controls playsInline preload="metadata" style={{ maxWidth: 320, maxHeight: 420, marginTop: 8, borderRadius: 10 }} />
          </details>
        )}
      </div>
    </details>
  );
}
