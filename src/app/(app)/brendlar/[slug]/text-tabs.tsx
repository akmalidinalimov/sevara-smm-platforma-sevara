"use client";
import { fmtDateTime } from "@/lib/fmt";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { restoreKnowledge, saveInstruction, saveKnowledgeAction } from "@/app/brand-actions";


function useSaver() {
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<{ error?: string; msg?: string }>) => {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    setMsg(r.error ? { t: r.error, bad: true } : { t: r.msg ?? "Saqlandi." });
    if (!r.error) setTimeout(() => setMsg(null), 2500);
    return !r.error;
  };
  return { msg, busy, run };
}

export function InstructionTab({ brandId, initial, updatedAt }: { brandId: number; initial: string; updatedAt: string }) {
  const [text, setText] = useState(initial);
  const s = useSaver();
  return (
    <div className="card grid" style={{ gap: 10 }}>
      <p className="muted small" style={{ margin: 0 }}>Brend ovozi, nimalar mumkin emas, har postda bo&apos;lishi shart narsalar.</p>
      <textarea className="input md" value={text} onChange={(e) => setText(e.target.value)} placeholder={"## Ovoz\n- …\n\n## Mumkin emas\n- …\n\n## Har postda shart\n- …"} />
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="muted small">Oxirgi o&apos;zgarish: {fmtDateTime(updatedAt)}</span>
        <div className="row">
          {s.msg && <span className={s.msg.bad ? "err" : "badge ok"}>{s.msg.t}</span>}
          <button className="btn" disabled={s.busy || text === initial} onClick={() => s.run(() => saveInstruction(brandId, text))}>Saqlash</button>
        </div>
      </div>
    </div>
  );
}

export function KnowledgeTab({ brandId, slug, initial, updatedAt, history }: { brandId: number; slug: string; initial: string; updatedAt: string | null; history: { id: number; at: string; lines: number }[] }) {
  const [text, setText] = useState(initial);
  const s = useSaver();
  const router = useRouter();
  return (
    <div className="grid">
      {!initial.trim() && (
        <div className="notice">
          Bilim bazasi bo&apos;sh. <Link href={`/brendlar/${slug}?tab=files`} style={{ textDecoration: "underline", fontWeight: 700 }}>&quot;Ma&apos;lumot fayllari&quot;</Link> tabida &quot;Bilim bazasini yaratish&quot; ni bosing yoki o&apos;zingiz yozing.
        </div>
      )}
      <div className="card grid" style={{ gap: 10 }}>
        <p className="muted small" style={{ margin: 0 }}>Brend tahlilchi agent yaratadi, siz tahrirlaysiz. Barcha agentlar brendni shundan biladi. Narx yo&apos;q joyda agentlar [NARX] belgisini qo&apos;yadi.</p>
        <textarea className="input md" style={{ minHeight: 560 }} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="row" style={{ justifyContent: "space-between" }}>
          <span className="muted small">Oxirgi yangilangan: {updatedAt ? fmtDateTime(updatedAt) : "—"}</span>
          <div className="row">
            {s.msg && <span className={s.msg.bad ? "err" : "badge ok"}>{s.msg.t}</span>}
            <button className="btn" disabled={s.busy || text === initial} onClick={async () => { if (await s.run(() => saveKnowledgeAction(brandId, text))) router.refresh(); }}>Saqlash</button>
          </div>
        </div>
      </div>
      {history.length > 0 && (
        <details className="card">
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>Oldingi nusxalar ({history.length})</summary>
          <table className="tbl" style={{ marginTop: 10 }}>
            <tbody>
              {history.map((h) => (
                <tr key={h.id}>
                  <td>{fmtDateTime(h.at)}</td>
                  <td className="muted">{h.lines} qator</td>
                  <td className="num">
                    <button className="btn ghost sm" onClick={async () => {
                      if (!confirm("Shu nusxaga qaytilsinmi? Hozirgi matn ham tarixda qoladi.")) return;
                      await restoreKnowledge(h.id);
                      window.location.reload();
                    }}>Shu nusxaga qaytish</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  );
}
