"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { kitDeckToCarousel, kitPostsToIdeas, runPartnerKit } from "@/app/partner-actions";
import { OBJECTIONS } from "@/lib/partners";

export type KitResult = {
  first_reply?: string;
  objections?: { key: string; client_says: string; answer: string }[];
  followups?: { day: number; text: string }[];
  presentation?: { title: string; slides: { title: string; points: string[] }[] };
  offer_posts?: { format: string; hook: string; angle: string; rubric: string }[];
  risks?: { problem: string; why: string; fix: string }[];
  ideas_added?: boolean;
  carousel_id?: number;
};
const OBJ = Object.fromEntries(OBJECTIONS);
const FMT: Record<string, string> = { carousel: "Karusel", reels: "Reels", post: "Post" };

function Copy({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return <button className="btn ghost sm" onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); } catch { /* */ } }}>{ok ? "✓" : "Nusxa"}</button>;
}

export default function KitView(props: { brandId: number; kit: { id: number; result: KitResult; at: string } | null; run: { status: string; progress: number; stage: string | null; error: string | null } | null }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [note, setNote] = useState("");
  const running = props.run && ["queued", "running"].includes(props.run.status);
  useEffect(() => { if (!running) return; const t = setInterval(() => router.refresh(), 2500); return () => clearInterval(t); }, [running, router]);
  const say = (r: { ok?: boolean; error?: string; msg?: string }) => { setMsg(r.error ? { text: r.error } : { ok: true, text: r.msg ?? "Saqlandi." }); router.refresh(); };
  const r = props.kit?.result;
  return (
    <div className="card" data-testid="partner-kit">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h3 style={{ margin: 0 }}>Hamkor to&apos;plami</h3>
        {props.kit && <span className="muted small">{props.kit.at}</span>}
      </div>
      <p className="muted small">Direct uchun birinchi javob, 5 ta e&apos;tirozga javob, follow-up xabarlar, taqdimot rejasi va taklif postlari. Daromad va&apos;dasi yo&apos;q — faqat o&apos;z yo&apos;lingiz, mahsulot va jamoa.</p>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <div className="field" style={{ flex: "1 1 260px" }}><label htmlFor="kn">Izoh (ixtiyoriy)</label><input id="kn" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></div>
        <button className="btn" disabled={busy || !!running} onClick={() => start(async () => say(await runPartnerKit(props.brandId, note)))} data-testid="kit-run">{props.kit ? "Qayta yaratish" : "To'plam yaratish"}</button>
      </div>
      {msg && <div className={`notice ${msg.ok ? "ok" : "bad"}`} style={{ marginTop: 10 }}>{msg.text}</div>}
      {running && <div className="notice" style={{ marginTop: 10 }} data-testid="kit-progress">⏳ {props.run!.progress}% — {props.run!.stage}</div>}
      {props.run?.status === "failed" && <div className="notice bad" style={{ marginTop: 10 }}>{props.run.error}</div>}
      {r && (
        <div className="grid" style={{ marginTop: 14 }}>
          <div>
            <h4 style={{ margin: "0 0 6px" }}>Birinchi javob (Direct)</h4>
            <div className="card" data-notr style={{ padding: 12, whiteSpace: "pre-line" }} data-testid="kit-first">{r.first_reply}</div>
            <div style={{ marginTop: 6 }}><Copy text={r.first_reply ?? ""} /></div>
          </div>
          <div>
            <h4 style={{ margin: "0 0 6px" }}>E&apos;tirozlarga javob</h4>
            <div className="grid" style={{ gap: 8 }}>
              {(r.objections ?? []).map((o) => (
                <div key={o.key} className="card" style={{ padding: 12 }} data-testid="kit-objection">
                  <b>{OBJ[o.key] ?? o.key}</b> <span className="muted small" data-notr>— &quot;{o.client_says}&quot;</span>
                  <div data-notr style={{ whiteSpace: "pre-line", marginTop: 6 }}>{o.answer}</div>
                  <div style={{ marginTop: 6 }}><Copy text={o.answer} /></div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h4 style={{ margin: "0 0 6px" }}>Follow-up xabarlar</h4>
            <div className="grid" style={{ gap: 8, gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,220px),1fr))" }}>
              {(r.followups ?? []).map((f) => (
                <div key={f.day} className="card" style={{ padding: 12 }} data-testid="kit-followup"><b>{f.day}-kun</b><div data-notr style={{ whiteSpace: "pre-line", marginTop: 4 }}>{f.text}</div><div style={{ marginTop: 6 }}><Copy text={f.text} /></div></div>
              ))}
            </div>
          </div>
          {r.presentation && (
            <div>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <h4 style={{ margin: "0 0 6px" }}>Taqdimot: <span data-notr>{r.presentation.title}</span></h4>
                {r.carousel_id
                  ? <Link className="btn ghost sm" href={`/kontent/${r.carousel_id}`} data-testid="kit-deck-open">Karuselni ochish →</Link>
                  : <button className="btn sm" disabled={busy} onClick={() => start(async () => say(await kitDeckToCarousel(props.kit!.id)))} data-testid="kit-deck">Taqdimotni karusel qilish</button>}
              </div>
              <ol data-notr style={{ margin: 0, paddingLeft: 20 }}>
                {r.presentation.slides.map((s, i) => <li key={i} data-testid="kit-slide"><b>{s.title}</b> — {s.points.join("; ")}</li>)}
              </ol>
            </div>
          )}
          <div>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h4 style={{ margin: "0 0 6px" }}>Taklif postlari (organik)</h4>
              <button className="btn ghost sm" disabled={busy || r.ideas_added} onClick={() => start(async () => say(await kitPostsToIdeas(props.kit!.id)))} data-testid="kit-ideas">{r.ideas_added ? "✓ G'oyalarga qo'shilgan" : "Postlarni g'oyalarga qo'shish"}</button>
            </div>
            <div className="grid" style={{ gap: 8, gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,220px),1fr))" }}>
              {(r.offer_posts ?? []).map((p, i) => <div key={i} className="card" style={{ padding: 12 }} data-testid="kit-post"><span className="pill">{FMT[p.format] ?? p.format}</span><div style={{ fontWeight: 600, marginTop: 4 }} data-notr>{p.hook}</div><div className="muted small" data-notr>{p.angle}</div></div>)}
            </div>
          </div>
          {(r.risks ?? []).length > 0 && (
            <div>
              <h4 style={{ margin: "0 0 6px" }}>Ochiq tanqid — xavflar</h4>
              {(r.risks ?? []).map((x, i) => <div key={i} className="notice bad" style={{ marginBottom: 6 }}><b data-notr>{x.problem}</b><br /><span data-notr>{x.why} → {x.fix}</span></div>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
