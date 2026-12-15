"use client";
import Link from "next/link";
import { useState } from "react";
import type { ItemView } from "@/lib/items";
import { QaBadge, StatusBadge, Steps, useLiveItem } from "@/components/live-item";
import Metrics from "./metrics";
import Workflow from "./workflow";
import MontagePlan from "./plan";
import FlowPanels from "../../studio/kontent/flow-panels"; // v2.7-port P2
import MediaGuard from "../../studio/kontent/media-guard";
import { approveScriptAction, chatEditAction, retryContent, revertVersion } from "@/app/actions";

function Copy({ text, label }: { text: string; label: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      className="btn ghost"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setOk(true);
        setTimeout(() => setOk(false), 1500);
      }}
    >
      {ok ? "Nusxalandi ✓" : label}
    </button>
  );
}

type Scene = { n: number; start_s: number; end_s: number; purpose?: string; visual: string; voiceover: string; on_screen_text: string; shot?: string };

/** Server va brauzerda bir xil (hydration): Asia/Tashkent = UTC+5 */
function tashkent(iso: string) {
  const d = new Date(new Date(iso).getTime() + 5 * 3600_000).toISOString();
  return `${d.slice(8, 10)}.${d.slice(5, 7)} ${d.slice(11, 16)}`;
}

const KIND_LABEL: Record<string, string> = { slides: "Dizayn", script: "Ssenariy", video: "Video", caption: "Matn", qa: "QA", transcript: "Transkript" };
const PROD_LABEL: Record<string, string> = { motion: "Motion video", filmed: "Suratga olinadi", montage: "Uslubli montaj", expert: "Ekspert video" };

export default function Detail({ initial }: { initial: ItemView }) {
  const [v, setV] = useLiveItem(initial);
  const refresh = async () => {
    const r = await fetch(`/api/items/${v.id}`, { cache: "no-store" });
    if (r.ok) setV(await r.json());
  };
  const isStories = v.format === "stories";
  const slides = (v.slides?.slides ?? []) as { n: number; png: string; headline: string; image_prompt_en: string | null }[];
  const ig = v.caption?.instagram;
  const issues = (v.qa?.issues ?? []) as { severity: string; location: string; quote: string; problem: string; fix: string }[];
  const prompts = slides.filter((s) => s.image_prompt_en).map((s) => `Slayd ${s.n}: ${s.image_prompt_en}`).join("\n\n");
  const script = v.script;
  const scenes = (script?.scenes ?? []) as Scene[];
  const busy = v.chainState === "running";
  const isPlan = script?.kind === "edit";

  const kinds = [
    slides.length > 0 && "slides",
    script && "script",
    v.video && "video",
    ig && "caption",
  ].filter(Boolean) as string[];

  return (
    <>
      <div className="row muted small" style={{ marginBottom: 6 }}>
        <Link href="/kutubxona">← Kutubxona</Link> · {v.brand.name} · {v.formatLabel}
        {v.format === "reels" && v.production && <> · {PROD_LABEL[v.production] ?? v.production}</>}
      </div>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 18 }}>
        <h1>{v.slides?.title ?? (isPlan ? v.title : script?.title) ?? v.title}</h1>
        <div className="row">
          <StatusBadge v={v} />
          <QaBadge qa={v.qa} />
        </div>
      </div>

      {(v.plannedDate || v.hook || v.pillar) && (
        <div className="row small" style={{ gap: 8, marginBottom: 14 }}>
          {v.plannedDate && <span className="pill" title={v.plannedTimeReason ?? ""}>🗓 {v.plannedDate.slice(8)}.{v.plannedDate.slice(5, 7)}.{v.plannedDate.slice(0, 4)}{v.plannedTime ? ` · ${v.plannedTime}` : ""}</span>}
          {v.pillar && <span className="pill">{v.pillar}</span>}
          {v.hook && <span className="muted">Hook: {v.hook}</span>}
        </div>
      )}
      <Workflow v={v} onDone={refresh} />
      {v.status === "published" && <Metrics itemId={v.id} initial={v.metric} onDone={refresh} />}
      <MediaGuard />
      <FlowPanels key={`${v.id}-${v.status}-${v.chainState}-${v.versions.length}`} itemId={v.id} />
      {v.chainState === "none" && kinds.length === 0 && (
        <div className="card row" style={{ marginBottom: 16, justifyContent: "space-between" }}>
          <div className="small">
            <b>Hali natija yo&apos;q.</b> Bu reja bandi — agentlar jamoasi yaratishi uchun ishga tushiring.
            {v.plannedTimeReason && <div className="muted">Joylash vaqti: {v.plannedTimeReason}</div>}
          </div>
          <button className="btn" onClick={async () => { await retryContent(v.id); setV({ ...v, chainState: "running" }); }}>✨ Hozir yaratish</button>
        </div>
      )}
      {v.chainState !== "done" && v.chainState !== "none" && (
        <div className="card" style={{ marginBottom: 16 }}>
          {busy && <div className="bar"><i style={{ width: `${Math.max(3, v.progress)}%` }} /></div>}
          <Steps v={v} />
          {v.chainState === "failed" && (
            <button className="btn ghost" style={{ marginTop: 12 }} onClick={async () => { await retryContent(v.id); setV({ ...v, chainState: "running" }); }}>
              Xato — qayta urinish
            </button>
          )}
        </div>
      )}

      {v.video?.mp4 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
            <b>Video · {v.video.duration_s} s · 1080×1920</b>
            <a className="btn" href={`/media/${v.video.mp4}`} download>⬇ MP4 yuklab olish</a>
          </div>
          <video className="reel" data-kf-video src={`/media/${v.video.mp4}`} poster={v.video.poster ? `/media/${v.video.poster}` : undefined} controls playsInline />
        </div>
      )}

      {isPlan && <MontagePlan v={v} onChange={(p) => setV({ ...v, ...p })} />}

      {script && !isPlan && (
        <details className="card" style={{ marginBottom: 16 }} open={v.chainState === "awaiting_script" || !v.video}>
          <summary className="row" style={{ justifyContent: "space-between", marginBottom: 10, cursor: "pointer" }}>
            <b>Ssenariy · {script.duration_s} s · {scenes.length} sahna</b>
            {v.chainState === "awaiting_script" && (
              <button className="btn" onClick={async () => { await approveScriptAction(v.id); setV({ ...v, chainState: "running" }); }}>
                ✓ Ssenariyni tasdiqlash
              </button>
            )}
          </summary>
          {v.chainState === "awaiting_script" && (
            <div className="issue major" style={{ marginBottom: 12 }}>
              Ssenariy tasdiqingizni kutmoqda. Tasdiqlasangiz {v.production === "filmed" ? "matn va QA" : "video, matn va QA"} tayyorlanadi. O&apos;zgartirish kerak bo&apos;lsa — pastdagi chatga yozing.
            </div>
          )}
          <div className="grid" style={{ gap: 8 }}>
            <div className="issue"><b>Hook:</b> {script.hook?.spoken} <span className="muted small">· ekranda: {script.hook?.on_screen} · {script.hook?.visual}</span></div>
            {scenes.map((s) => (
              <div key={s.n} className="scene">
                <div className="muted small">{s.n} · {s.start_s}–{s.end_s} s{s.purpose ? ` · ${s.purpose}` : ""}</div>
                <div><b>Ovoz:</b> {s.voiceover}</div>
                <div><b>Ekranda:</b> {s.on_screen_text}</div>
                <div className="small muted"><b>Kadr:</b> {s.visual}{s.shot ? ` · ${s.shot}` : ""}</div>
              </div>
            ))}
            <div className="small"><b>CTA:</b> {script.cta} · <b>Musiqa:</b> {script.music}</div>
            {script.cover?.text && <div className="small"><b>Muqova:</b> {script.cover.text}</div>}
          </div>
        </details>
      )}

      {slides.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
            <b>{isStories ? "Kadrlar" : "Slaydlar"} · {slides.length} ta · {isStories ? "1080×1920" : "1080×1350"}</b>
            <div className="row">
              {prompts && <Copy text={prompts} label="Rasm prompti (EN) — nusxalash" />}
              <a className="btn" href={`/api/items/${v.id}/zip`}>⬇ ZIP yuklab olish</a>
            </div>
          </div>
          <div className={`strip ${isStories ? "tall" : ""}`}>
            {slides.map((s) => (
              <a key={s.n} href={`/media/${s.png}`} target="_blank">
                <img src={`/media/${s.png}`} alt={s.headline} />
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="two">
        {ig ? (
          <div className="card grid" style={{ alignContent: "start" }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <b>Caption · Instagram</b>
              <Copy text={`${ig.caption}\n\n${(ig.hashtags ?? []).join(" ")}`} label="Nusxalash" />
            </div>
            <div className="caption">{ig.caption}</div>
            <div className="row">
              <span className="muted small">{(ig.hashtags ?? []).join(" ")}</span>
              <Copy text={(ig.hashtags ?? []).join(" ")} label="Hashtaglar" />
            </div>
            {v.caption?.alt_first_lines?.length > 0 && (
              <div className="small">
                <b>Muqobil birinchi qatorlar:</b>
                <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                  {v.caption.alt_first_lines.map((l: string, i: number) => <li key={i}>{l}</li>)}
                </ul>
              </div>
            )}
            {v.caption?.telegram?.text && (
              <details>
                <summary className="small" style={{ cursor: "pointer", fontWeight: 600 }}>Telegram varianti</summary>
                <div className="caption" style={{ marginTop: 8 }}>{v.caption.telegram.text}</div>
              </details>
            )}
          </div>
        ) : <div />}
        {v.qa && (
          <div className="card grid" style={{ alignContent: "start" }}>
            <b>Sifat nazorati (QA) · {v.qa.score}/100</b>
            {issues.length === 0 && <div className="muted">Kamchilik topilmadi.</div>}
            {issues.map((i, k) => (
              <div key={k} className={`issue ${i.severity}`}>
                <div className="small muted">{i.severity} · {i.location}</div>
                {i.quote && <div><i>«{i.quote}»</i></div>}
                <div>{i.problem}</div>
                <div className="small"><b>Tuzatish:</b> {i.fix}</div>
              </div>
            ))}
            {v.qa.strengths?.length > 0 && (
              <div className="small"><b>Kuchli tomonlar:</b> {v.qa.strengths.join(" · ")}</div>
            )}
          </div>
        )}
      </div>

      {kinds.length > 0 && <Chat v={v} kinds={kinds} busy={busy} onSent={() => setV({ ...v, chainState: "running" })} />}

      {v.versions.length > kinds.length && <Versions v={v} onDone={refresh} />}

      {(v.slides?.notes || v.video?.notes || script?.notes) && (
        <details className="card" style={{ marginTop: 16 }}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Agent izohlari</summary>
          {[v.slides?.notes, script?.notes, v.video?.notes].filter(Boolean).map((n: string, i: number) => (
            <p key={i} className="small" style={{ whiteSpace: "pre-wrap" }}>{n}</p>
          ))}
        </details>
      )}
    </>
  );
}

function Chat({ v, kinds, busy, onSent }: { v: ItemView; kinds: string[]; busy: boolean; onSent: () => void }) {
  const [kind, setKind] = useState(v.chainState === "awaiting_script" ? "script" : kinds[0]);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const msgs = v.chat.filter((c) => c.kind === kind);
  return (
    <div className="card grid" style={{ marginTop: 16 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <b>Tahrirlash chati</b>
        <div className="chips">
          {kinds.map((k) => (
            <button key={k} type="button" className={`chip ${k === kind ? "on" : ""}`} onClick={() => setKind(k)}>{k === "script" && v.script?.kind === "edit" ? "Montaj rejasi" : KIND_LABEL[k]}</button>
          ))}
        </div>
      </div>
      {msgs.length > 0 && (
        <div className="chat">
          {msgs.map((m) => (
            <div key={m.id} className={`msg ${m.role}`}>{m.text}</div>
          ))}
        </div>
      )}
      <form
        className="row"
        style={{ alignItems: "stretch" }}
        onSubmit={async (e) => {
          e.preventDefault();
          setSending(true);
          setErr("");
          const r = await chatEditAction(v.id, kind, text);
          setSending(false);
          if (r?.error) return setErr(r.error);
          setText("");
          onSent();
        }}
      >
        <textarea
          className="input"
          style={{ flex: 1, minHeight: 52 }}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={v.script?.kind === "edit" && (kind === "script" || kind === "video") ? "Masalan: boshidagi salomlashishni kesing, subtitr sariq emas yashil, oxirida CTA «Direct'ga yozing»" : kind === "slides" ? "Masalan: 3-slaydda matn kattaroq, fon och rangda" : kind === "script" ? "Masalan: hook qisqaroq, oxirida savol bilan tugasin" : kind === "video" ? "Masalan: sekinroq o'tishlar, logotip oxirida" : "Masalan: rasmiyroq ohang, emojilar kamroq"}
          disabled={busy}
        />
        <button className="btn" disabled={busy || sending || text.trim().length < 2}>{busy ? "Agent ishlayapti…" : "Yuborish"}</button>
      </form>
      {err && <div className="err">{err}</div>}
    </div>
  );
}

function Versions({ v, onDone }: { v: ItemView; onDone: () => void }) {
  return (
    <details className="card" style={{ marginTop: 16 }}>
      <summary style={{ cursor: "pointer", fontWeight: 600 }}>Versiyalar ({v.versions.length})</summary>
      <div className="grid" style={{ gap: 6, marginTop: 10 }}>
        {v.versions.map((x) => (
          <div key={x.id} className="row small" style={{ justifyContent: "space-between", borderBottom: "1px solid var(--line)", paddingBottom: 6 }}>
            <span>
              <b>{KIND_LABEL[x.kind] ?? x.kind}</b> · {x.createdBy} · {tashkent(x.createdAt)}
            </span>
            {x.isCurrent ? (
              <span className="badge ok">joriy</span>
            ) : (
              <button className="btn ghost" style={{ padding: "5px 10px" }} onClick={async () => { await revertVersion(x.id); onDone(); }}>
                Shu versiyaga qaytish
              </button>
            )}
          </div>
        ))}
      </div>
    </details>
  );
}
