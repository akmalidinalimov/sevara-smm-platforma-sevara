"use client";
import { fmtDateTime } from "@/lib/fmt";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { deleteSourceFile, runAnalyst } from "@/app/brand-actions";

type F = { id: number; filename: string; mime: string; sizeBytes: number; uploadedAt: string; chars: number };
type Run = { id: number; status: string; progress: number; stage: string | null; error: string | null; finishedAt: string | null; gaps: { topic: string; question: string }[]; conflicts: { topic: string; versions: string[] }[] } | null;

const size = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

export default function Files({ brandId, slug }: { brandId: number; slug: string }) {
  const [files, setFiles] = useState<F[] | null>(null);
  const [run, setRun] = useState<Run>(null);
  const [msg, setMsg] = useState<{ t: string; k: "ok" | "bad" | "" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([fetch(`/api/brands/${brandId}/files`, { cache: "no-store" }), fetch(`/api/brands/${brandId}/analyst`, { cache: "no-store" })]);
    if (a.ok) setFiles(await a.json());
    if (b.ok) setRun(await b.json());
  }, [brandId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);
  const working = run && ["queued", "running"].includes(run.status);
  useEffect(() => {
    if (!working) return;
    const t = setTimeout(load, 1500);
    return () => clearTimeout(t);
  }, [run, working, load]);

  const upload = async (list: FileList | File[]) => {
    const arr = Array.from(list);
    if (!arr.length) return;
    const fd = new FormData();
    arr.forEach((f) => fd.append("files", f));
    setBusy(true);
    setMsg(null);
    const r = await fetch(`/api/brands/${brandId}/files`, { method: "POST", body: fd });
    const j = await r.json().catch(() => ({ error: "Yuklashda xato" }));
    setBusy(false);
    if (input.current) input.current.value = "";
    if (!r.ok || j.error) return setMsg({ t: j.error ?? "Yuklashda xato", k: "bad" });
    setMsg({ t: j.warnings?.length ? j.warnings.join(" · ") : `${arr.length} ta fayl yuklandi, matni ajratildi.`, k: j.warnings?.length ? "" : "ok" });
    await load();
  };

  return (
    <div className="grid">
      <label
        className={`drop ${over ? "over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void upload(e.dataTransfer.files); }}
      >
        <span style={{ fontSize: 30 }}>⬆</span>
        <b>{busy ? "Yuklanmoqda, matn ajratilmoqda…" : "Fayllarni shu yerga tashlang yoki bosing"}</b>
        <small className="muted">Brend haqida fayllarni yuklang: .srt, .txt, .md, .pdf, .docx. · 20 MB gacha · bir martada 10 tagacha · Fayllarda mijozlarning shaxsiy ma&apos;lumotlarini (telefon, pasport) qoldirmang.</small>
        <input ref={input} type="file" multiple hidden accept=".srt,.txt,.md,.pdf,.docx" disabled={busy} onChange={(e) => e.target.files && upload(e.target.files)} />
      </label>
      {msg && <div className={`notice ${msg.k}`}>{msg.t}</div>}

      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="tbl cards">
          <thead><tr><th>Fayl nomi</th><th>Turi</th><th className="num">Hajmi</th><th className="num">Matn</th><th>Yuklangan sana</th><th></th></tr></thead>
          <tbody>
            {files === null && <tr><td colSpan={6} className="muted">Yuklanmoqda…</td></tr>}
            {files?.length === 0 && <tr><td colSpan={6} className="muted">Brend haqida fayllarni yuklang: .srt, .txt, .md, .pdf, .docx.</td></tr>}
            {files?.map((f) => (
              <tr key={f.id}>
                <td><b>📄 {f.filename}</b></td>
                <td>{f.filename.split(".").pop()}</td>
                <td className="num">{size(f.sizeBytes)}</td>
                <td className="num">{f.chars ? `${f.chars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} belgi` : <span className="badge bad">matn yo&apos;q</span>}</td>
                <td>{fmtDateTime(f.uploadedAt)}</td>
                <td className="num">
                  <button className="btn ghost sm" title="O'chirish" onClick={async () => {
                    if (!confirm(`"${f.filename}" o'chirilsinmi?`)) return;
                    await deleteSourceFile(f.id);
                    await load();
                  }}>🗑</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card grid" style={{ gap: 10 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <b>Bilim bazasi</b>
            <div className="muted small">Brend tahlilchi agent fayllarni o&apos;qib, har faktga manba bilan bilim bazasini yozadi. Barcha agentlar brendni shundan biladi.</div>
          </div>
          <button className="btn" disabled={!!working || busy} onClick={async () => {
            const r = await runAnalyst(brandId);
            setMsg(r.error ? { t: r.error, k: "bad" } : { t: r.msg ?? "", k: "ok" });
            await load();
          }}>✨ Bilim bazasini yaratish</button>
        </div>
        {run && working && (
          <div className="grid" style={{ gap: 6 }}>
            <div className="bar"><i style={{ width: `${Math.max(3, run.progress)}%` }} /></div>
            <div className="small muted">Brend tahlilchi · {run.stage} · {run.progress}%</div>
          </div>
        )}
        {run?.status === "failed" && <div className="notice bad">Brend tahlilchi xato bilan tugadi: {run.error}</div>}
        {run?.status === "succeeded" && (
          <div className="notice ok">
            Bilim bazasi tayyor ({run.finishedAt ? fmtDateTime(run.finishedAt) : ""}). <Link href={`/brendlar/${slug}?tab=kb`} style={{ fontWeight: 700, textDecoration: "underline" }}>Ko&apos;rish va tahrirlash →</Link>
          </div>
        )}
        {run?.status === "succeeded" && run.gaps.length > 0 && (
          <div className="grid" style={{ gap: 6 }}>
            <b className="small">Agentning savollari (fayllarda yo&apos;q ma&apos;lumot):</b>
            {run.gaps.map((g, i) => <div key={i} className="issue major"><b>{g.topic}:</b> {g.question}</div>)}
          </div>
        )}
        {run?.status === "succeeded" && run.conflicts.length > 0 && (
          <div className="grid" style={{ gap: 6 }}>
            <b className="small">Ziddiyatlar (fayllar bir-biriga mos emas):</b>
            {run.conflicts.map((c, i) => <div key={i} className="issue critical"><b>{c.topic}:</b> {c.versions.join(" / ")}</div>)}
          </div>
        )}
      </div>
    </div>
  );
}
