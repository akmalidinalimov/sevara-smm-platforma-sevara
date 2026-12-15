"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { applyRubrics, auditPostsToIdeas, deleteShot, runAuditAction, saveIgHandle } from "@/app/m11-actions";
import type { Rubric } from "@/lib/m11";

type Risk = { problem: string; why: string; fix: string };
type Score = { score: number; why: string };
export type AuditResult = {
  mode: "full" | "positioning";
  positioning: string;
  story: { past: string; turn: string; now: string };
  mission: string;
  scores: Record<string, Score> | null;
  bio_variants: { text: string; cta: string }[];
  highlights: { name: string; content: string; cover: string }[];
  starter_posts: { rubric: string; format: string; hook: string; why: string; pin: boolean }[];
  rubrics: Rubric[];
  risks: Risk[];
  notes?: string;
  ideas_added?: boolean;
  qa?: { praise_words: string[]; policy_hits: { why: string; quote: string }[] };
};

const SCORE_L: Record<string, string> = { bio: "Bio", avatar: "Avatar", highlights: "Highlights", pinned: "Pin postlar", grid: "Lenta", funnel: "Voronka" };
const FMT: Record<string, string> = { carousel: "Karusel", reels: "Reels", post: "Post" };

export default function AuditTab(props: {
  brandId: number;
  ig: string | null;
  shots: { id: number; url: string }[];
  audit: { id: number; at: string; mode: string; result: AuditResult } | null;
  run: { status: string; progress: number; stage: string | null; error: string | null } | null;
  rubrics: Rubric[];
}) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [ig, setIg] = useState(props.ig ? `@${props.ig}` : "");
  const [busy, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);
  const running = props.run && ["queued", "running"].includes(props.run.status);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => router.refresh(), 2500);
    return () => clearInterval(t);
  }, [running, router]);
  const say = (r: { ok?: boolean; error?: string; msg?: string }) => { setMsg(r.error ? { text: r.error } : { ok: true, text: r.msg ?? "Saqlandi." }); router.refresh(); };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const fd = new FormData();
    [...files].forEach((f) => fd.append("shot", f));
    const r = await fetch(`/api/brands/${props.brandId}/shots`, { method: "POST", body: fd });
    const j = await r.json().catch(() => ({ error: "Yuklashda xato" }));
    say(j.error ? j : { ok: true, msg: "Skrinshot yuklandi. To'liq audit uchun \"Auditni boshlash\"ni bosing." });
    if (fileRef.current) fileRef.current.value = "";
  };
  const a = props.audit?.result ?? null;
  const offer = (a?.rubrics ?? []).filter((r) => r.offer).reduce((s, r) => s + r.share, 0);
  const rubName = (k: string) => (a?.rubrics ?? props.rubrics).find((r) => r.key === k)?.name ?? k;

  return (
    <div className="grid" data-testid="audit-tab" style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
      <div className="card">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <h3 style={{ margin: 0 }}>Profil auditi</h3>
            <div className="muted small">Skrinshot bo&apos;lsa — to&apos;liq audit (6 ta ball). Bo&apos;lmasa — pozitsiya rejimi.</div>
          </div>
          <button className="btn" data-testid="audit-run" disabled={busy || !!running} onClick={() => start(async () => say(await runAuditAction(props.brandId)))}>
            {running ? `Audit ketmoqda… ${props.run!.progress}%` : props.audit ? "↻ Auditni qayta boshlash" : "Auditni boshlash"}
          </button>
        </div>
        {running && <div className="bar" style={{ marginTop: 10 }}><i style={{ width: `${props.run!.progress}%` }} /></div>}
        {running && <div className="muted small" style={{ marginTop: 6 }}>{props.run!.stage}</div>}
        {props.run?.status === "failed" && <div className="notice bad" style={{ marginTop: 10 }}>Audit yakunlanmadi: {props.run.error}</div>}
        {msg && <div className={`notice ${msg.ok ? "ok" : "bad"}`} style={{ marginTop: 10 }}>{msg.text}</div>}
        <div className="row" style={{ marginTop: 14, alignItems: "flex-end" }}>
          <div className="field" style={{ flex: "1 1 220px" }}>
            <label htmlFor="ig">Instagram manzili</label>
            <input id="ig" className="input" placeholder="@manzil" value={ig} onChange={(e) => setIg(e.target.value)} data-testid="ig-handle" />
          </div>
          <button className="btn ghost" disabled={busy} onClick={() => start(async () => say(await saveIgHandle(props.brandId, ig)))}>Saqlash</button>
        </div>
        <div style={{ marginTop: 14 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <b className="small">Profil skrinshotlari ({props.shots.length}/6)</b>
            <label className="btn ghost sm" style={{ cursor: props.shots.length >= 6 ? "not-allowed" : "pointer" }}>
              + Skrinshot yuklash
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" multiple hidden disabled={props.shots.length >= 6} onChange={(e) => upload(e.target.files)} data-testid="shot-input" />
            </label>
          </div>
          {props.shots.length > 0 && (
            <div className="row" style={{ marginTop: 8 }}>
              {props.shots.map((s) => (
                <div key={s.id} className="shot">
                  <img src={s.url} alt="skrinshot" />
                  <button className="btn ghost sm" aria-label="O'chirish" onClick={() => start(async () => say(await deleteShot(s.id)))}>✕</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {a && (
        <>
          {a.mode === "positioning" && (
            <div className="notice" data-testid="t62">Skrinshot yo&apos;q — pozitsiya rejimi. To&apos;liq audit uchun profil skrinshotlarini yuklang.</div>
          )}
          <div className="muted small">Oxirgi audit: {props.audit!.at} · {a.mode === "full" ? "To'liq audit" : "Pozitsiya rejimi"}</div>
          {a.qa && a.qa.praise_words.length > 0 && <div className="issue minor">QA (minor): audit matnida maqtov so&apos;zlari bor — {a.qa.praise_words.join(", ")}</div>}

          {a.mode === "full" && a.scores && (
            <div className="card" data-testid="audit-scores">
              <h3 style={{ marginTop: 0 }}>Profil bahosi</h3>
              <div className="scorebox">
                {Object.entries(SCORE_L).map(([k, l]) => (
                  <div key={k}>
                    <b style={{ color: (a.scores![k]?.score ?? 0) >= 7 ? "#1f9d55" : (a.scores![k]?.score ?? 0) >= 5 ? "#d69e2e" : "#e53e3e" }}>{a.scores![k]?.score ?? "—"}</b>
                    <span className="muted small"> /10 · {l}</span>
                    <div className="small" style={{ marginTop: 4 }}>{a.scores![k]?.why}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card">
            <h3 style={{ marginTop: 0 }}>Pozitsiya</h3>
            <p style={{ fontSize: 18, fontWeight: 700, margin: "4px 0 12px" }} data-testid="positioning">&ldquo;{a.positioning}&rdquo;</p>
            <div className="m11g" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(min(180px,100%),1fr))" }}>
              <div className="card" style={{ margin: 0, background: "var(--surface2)" }}><div className="muted small">O&apos;tmish</div>{a.story.past}</div>
              <div className="card" style={{ margin: 0, background: "var(--surface2)" }}><div className="muted small">Burilish</div>{a.story.turn}</div>
              <div className="card" style={{ margin: 0, background: "var(--surface2)" }}><div className="muted small">Hozir</div>{a.story.now}</div>
            </div>
            <p className="small" style={{ marginBottom: 0 }}><b>Missiya:</b> {a.mission}</p>
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0 }}>Bio — 3 variant <span className="muted small">≤150 belgi</span></h3>
            <div className="m11g">
              {a.bio_variants.map((b, i) => (
                <div key={i} className="card" data-testid="bio" style={{ background: "var(--surface2)" }}>
                  <div style={{ whiteSpace: "pre-wrap" }}>{b.text}</div>
                  <div className="row muted small" style={{ marginTop: 8, justifyContent: "space-between" }}>
                    <span>{[...b.text].length} belgi · CTA: {b.cta}</span>
                    <button className="btn ghost sm" onClick={() => { void navigator.clipboard?.writeText(b.text); setMsg({ ok: true, text: `${i + 1}-bio nusxalandi.` }); }}>Nusxa</button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0 }}>Highlights</h3>
            <div className="m11g">
              {a.highlights.map((h, i) => (
                <div key={i} className="small"><b>{h.name}</b> — {h.content}<div className="muted">Muqova: {h.cover}</div></div>
              ))}
            </div>
          </div>

          <div className="card" data-testid="audit-rubrics">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h3 style={{ margin: 0 }}>Rubrikalar</h3>
              <span className={`badge ${offer > 30 ? "bad" : "ok"}`}>70 / 30 qoidasi: taklif {offer}% {offer > 30 ? "✕" : "✓"}</span>
            </div>
            <div className="grid" style={{ gap: 8, marginTop: 10 }}>
              {a.rubrics.map((r) => (
                <div key={r.key}>
                  <div className="row small" style={{ justifyContent: "space-between" }}><span><b>{r.name}</b>{r.offer && <span className="badge warn" style={{ marginLeft: 6 }}>taklif</span>} <span className="muted">{r.desc}</span></span><b>{r.share}%</b></div>
                  <div className="bar"><i style={{ width: `${r.share}%` }} /></div>
                </div>
              ))}
            </div>
            <button className="btn" style={{ marginTop: 12 }} data-testid="apply-rubrics" disabled={busy}
              onClick={() => { if (confirm("Brend rubrikalari shu taklif bilan almashtirilsinmi? Strateg keyingi rejada shulardan foydalanadi.")) start(async () => say(await applyRubrics(props.brandId, JSON.stringify(a.rubrics)))); }}>
              Rubrikalarni qo&apos;llash
            </button>
          </div>

          <div className="card">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h3 style={{ margin: 0 }}>Boshlang&apos;ich 9 post (pin + lenta)</h3>
              {a.ideas_added ? <Link className="btn ghost sm" href="/yarat">Content Lab&apos;da ko&apos;rish →</Link> : (
                <button className="btn sm" data-testid="posts-to-ideas" disabled={busy} onClick={() => start(async () => say(await auditPostsToIdeas(props.audit!.id)))}>9 postni g&apos;oyalarga qo&apos;shish</button>
              )}
            </div>
            <div className="m11g" style={{ marginTop: 10 }}>
              {a.starter_posts.map((p, i) => (
                <div key={i} className="card" style={{ background: "var(--surface2)" }}>
                  <div className="muted small">{p.pin ? "📌 Pin · " : ""}{FMT[p.format] ?? p.format} · {rubName(p.rubric)}</div>
                  <b>{p.hook}</b>
                  <div className="small muted" style={{ marginTop: 4 }}>{p.why}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="card" data-testid="audit-risks">
            <h3 style={{ marginTop: 0 }}>Ochiq tanqid — xavflar</h3>
            <div className="grid" style={{ gap: 8 }}>
              {a.risks.map((r, i) => (
                <div key={i} className="issue major"><b>{r.problem}</b><div className="small">{r.why}</div><div className="small"><b>Nima qilish:</b> {r.fix}</div></div>
              ))}
            </div>
            {a.notes && <p className="muted small" style={{ marginBottom: 0 }}>{a.notes}</p>}
          </div>
        </>
      )}
    </div>
  );
}
