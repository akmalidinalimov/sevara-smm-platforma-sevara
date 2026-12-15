"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "@/components/modal";
import { pingClaude, resetAgentModels, restoreAction, revokeSession, saveSystem, setAgentModel, setCredentials, templateImportAction } from "@/app/settings-actions";
import { ALLOWED_MODELS } from "@/lib/settings-ui";
import { fmtDateTime, fmtInt } from "@/lib/fmt";

type Res = { ok?: boolean; error?: string; msg?: string; password?: string; detail?: string };
type U = { id: number; login: string; name: string; role: string; status: string };
type S = { id: string; login: string; name: string; createdAt: string };
type L = { id: number; actor: string; action: string; target: string | null; detail: string; at: string };
const ACT: Record<string, string> = { credentials: "Login/parol", model_change: "Model", sessions_revoke: "Sessiya", backup: "Zaxira", restore: "Tiklash", template_import: "Shablon", settings: "Sozlama" };

/** Tizim tabi — faqat Admin (D48, D50, D51, F44) */
export default function SystemTab(p: {
  sys: { runLimit: number; aiCost: number }; used: number;
  claude: { mode: string; hasKey: boolean; last: { ok: boolean; at: string; detail: string } | null };
  models: { agent: string; model: string; def: string; area: string }[];
  users: U[]; sessions: S[]; log: L[]; currentSession: string;
}) {
  const r = useRouter();
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  const [cred, setCred] = useState<U | null>(null);
  const [temp, setTemp] = useState<string | null>(null);
  const [warnOpus, setWarnOpus] = useState<{ agent: string } | null>(null);
  const [restore, setRestore] = useState(false);
  const say = (x: Res) => setMsg(x.error ? { t: x.error, bad: true } : { t: x.msg ?? "Saqlandi ✓" });
  const run = async (k: string, fn: () => Promise<Res>) => { setBusy(k); const x = await fn(); setBusy(""); say(x); if (!x.error) r.refresh(); return x; };
  const pct = p.sys.runLimit ? Math.round((p.used / p.sys.runLimit) * 100) : null;

  return (
    <div className="grid" style={{ gap: 16 }}>
      {msg && <div className={`notice ${msg.bad ? "bad" : "ok"}`} role="status">{msg.t}</div>}

      <div className="card grid" style={{ gap: 10 }} data-testid="claude">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>Claude ulanishi</h2>
          <button className="btn sm" disabled={busy === "ping"} onClick={() => run("ping", pingClaude)}>{busy === "ping" ? "Tekshirilmoqda…" : "Tekshirish"}</button>
        </div>
        <div className="row small" style={{ gap: 14 }}>
          <span>Rejim: <b>{p.claude.mode === "api_key" ? "API kaliti (.env)" : "Obuna (claude login)"}</b></span>
          <span>API kaliti: <b>{p.claude.hasKey ? "bor" : "yo'q"}</b></span>
          {p.claude.last && <span>Oxirgi tekshiruv: <b style={{ color: p.claude.last.ok ? "var(--ok)" : "var(--bad)" }} data-testid="ping-state">{p.claude.last.ok ? "ishlayapti ✅" : "javob yo'q ❌"}</b> · {fmtDateTime(p.claude.last.at)}</span>}
        </div>
        {p.claude.last && !p.claude.last.ok && <small className="muted">{p.claude.last.detail}. Yo&apos;riqnoma: terminalda <code>claude</code> ni ishga tushirib obuna bilan kiring yoki .env ga ANTHROPIC_API_KEY qo&apos;ying, so&apos;ng qayta &quot;Tekshirish&quot;.</small>}
        <div className="notice">Real ish faqat agentlikning o&apos;z Claude obunasi yoki API kaliti bilan. Platforma Claude login/token so&apos;ramaydi va saqlamaydi.</div>
      </div>

      <form className="card grid" style={{ gap: 10 }} action={async (fd) => { await run("sys", () => saveSystem(fd)); }}>
        <h2 style={{ margin: 0 }}>AI ishlatish</h2>
        <div className="g3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <div className="field"><label htmlFor="rl">Oylik chegara (agent ishlari, 0 = cheksiz)</label><input id="rl" name="runLimit" className="input" type="number" min={0} defaultValue={p.sys.runLimit} /></div>
          <div className="field"><label htmlFor="ac">AI obuna xarajati (so&apos;m/oy, R2 uchun)</label><input id="ac" name="aiCost" className="input" inputMode="numeric" defaultValue={p.sys.aiCost} /></div>
        </div>
        <div className="row small" style={{ gap: 8 }}>
          <span>Bu oy: <b data-testid="used">{p.used}</b>{p.sys.runLimit ? ` / ${fmtInt(p.sys.runLimit)} (${pct}%)` : ""}</span>
          {p.sys.runLimit > 0 && <div style={{ flex: 1, minWidth: 120, height: 8, background: "var(--surface2)", borderRadius: 99 }}><div style={{ width: `${Math.min(100, pct ?? 0)}%`, height: "100%", borderRadius: 99, background: (pct ?? 0) >= 100 ? "var(--bad)" : (pct ?? 0) >= 80 ? "var(--warn)" : "var(--accent)" }} /></div>}
        </div>
        <small className="muted">80% va 100% da bildirishnoma keladi, ishlar to&apos;xtamaydi.</small>
        <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn sm" disabled={busy === "sys"}>Saqlash</button></div>
      </form>

      <div className="card" style={{ overflowX: "auto" }}>
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
          <h2 style={{ margin: 0 }}>Agent modellari</h2>
          <button className="btn ghost sm" onClick={() => { if (confirm("Barcha modellar standartga qaytarilsinmi?")) void run("reset", resetAgentModels); }}>↺ Standartga qaytarish</button>
        </div>
        <p className="muted small" style={{ marginTop: 0 }}>Faqat ruxsat etilgan ro&apos;yxatdan. O&apos;zgarish keyingi ishdan kuchga kiradi (navbatdagi va ishlayotgan ish o&apos;z modelida qoladi). Opus — limit ~5× tez tugaydi, AI ulushi og&apos;irligi 5×.</p>
        <table className="tbl cards" data-testid="models">
          <thead><tr><th>Agent</th><th>Model</th><th>Standart</th></tr></thead>
          <tbody>
            {p.models.map((m) => (
              <tr key={m.agent} data-agent={m.agent}>
                <td><b>{m.agent}</b></td>
                <td data-label="Model">
                  <select className="input" style={{ width: 130 }} value={m.model} aria-label={`${m.agent} modeli`} onChange={(e) => {
                    const v = e.target.value;
                    if (v === "opus" && m.model !== "opus") setWarnOpus({ agent: m.agent });
                    else void run("m", () => setAgentModel(m.agent, v));
                  }}>
                    {ALLOWED_MODELS.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </td>
                <td data-label="Standart">{m.model !== m.def ? <span className="pill" style={{ background: "#fff4d6" }}>o&apos;zgartirilgan · standart {m.def}</span> : <small className="muted">{m.def}</small>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <h2 style={{ marginTop: 0 }}>Foydalanuvchilar</h2>
        <table className="tbl cards" data-testid="users">
          <tbody>
            {p.users.map((u) => (
              <tr key={u.id}>
                <td><b>{u.name}</b><br /><small className="muted">{u.login} · {u.role === "admin" ? "Admin" : "Rahbar"}</small></td>
                <td className="num"><button className="btn ghost sm" onClick={() => { setTemp(null); setCred(u); }} data-cred={u.login}>🔑 Login / parol</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <h3 style={{ margin: "16px 0 6px", fontSize: 15 }}>Faol sessiyalar</h3>
        <table className="tbl cards" data-testid="sessions">
          <tbody>
            {p.sessions.map((s) => (
              <tr key={s.id}>
                <td><b>{s.name}</b> <small className="muted">{s.login}</small>{s.id === p.currentSession && <span className="pill">shu qurilma</span>}</td>
                <td data-label="Kirgan"><small>{fmtDateTime(s.createdAt)}</small></td>
                <td className="num">{s.id !== p.currentSession && <button className="btn ghost sm" onClick={() => run("s", () => revokeSession(s.id))}>Chiqarish</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card grid" style={{ gap: 10 }}>
        <h2 style={{ margin: 0 }}>Zaxira va shablon</h2>
        <div className="row" style={{ gap: 8 }}>
          <a className="btn sm" href="/api/admin/backup" data-testid="backup">⬇ Zaxira yuklab olish (JSON)</a>
          <button className="btn ghost sm" onClick={() => setRestore(true)}>⬆ Zaxiradan tiklash</button>
          <a className="btn ghost sm" href="/api/admin/template" data-testid="tpl-export">⬇ Sozlamalar shabloni</a>
          <form className="row" style={{ gap: 6 }} action={async (fd) => { await run("tpl", () => templateImportAction(fd)); }}>
            <input type="file" name="file" accept="application/json" className="small" aria-label="Shablon fayli" data-testid="tpl-file" />
            <button className="btn ghost sm">Shablonni qo&apos;llash</button>
          </form>
        </div>
        <small className="muted">Shablon — ko&apos;rinish, paket, kechki navbat, bildirishnomalar, chegara (kontent va moliyasiz): keyingi mijoz nusxasi uchun. Real serverda zaxira har kecha avtomatik (oxirgi bosqich).</small>
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <h2 style={{ marginTop: 0 }}>Jurnal</h2>
        {p.log.length === 0 ? <p className="muted">Yozuv yo&apos;q.</p> : (
          <table className="tbl cards" data-testid="audit">
            <tbody>
              {p.log.map((l) => (
                <tr key={l.id}><td><b>{ACT[l.action] ?? l.action}</b> {l.target && <small className="muted">· {l.target}</small>}<br /><small>{l.detail}</small></td><td data-label="Kim"><small>{l.actor}</small></td><td data-label="Qachon"><small>{fmtDateTime(l.at)}</small></td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {cred && (
        <Modal title={`Login / parol — ${cred.name}`} onClose={() => setCred(null)}>
          {temp ? (
            <div className="grid" style={{ gap: 10 }}>
              <div className="notice ok" data-testid="temp-pw">Vaqtinchalik parol: <b style={{ fontFamily: "monospace", fontSize: 16 }}>{temp}</b>. Uni hozir nusxalang — qayta ko&apos;rsatilmaydi.</div>
              <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
                <button className="btn ghost" onClick={() => navigator.clipboard?.writeText(temp)}>Nusxalash</button>
                <button className="btn" onClick={() => setCred(null)}>Yopish</button>
              </div>
            </div>
          ) : (
            <form className="grid" style={{ gap: 12 }} action={async (fd) => { const x = await run("cred", () => setCredentials(cred.id, fd)); if (x.password) setTemp(x.password); else if (x.ok) setCred(null); }}>
              <div className="field"><label htmlFor="cl">Login</label><input id="cl" name="login" className="input" defaultValue={cred.login} required pattern="[a-z0-9._-]{3,32}" /></div>
              <div className="field"><label htmlFor="cp">Yangi parol</label><input id="cp" name="password" type="password" className="input" autoComplete="new-password" placeholder="bo'sh qoldirsangiz — vaqtinchalik parol yaratiladi" /></div>
              <small className="muted">Kamida 10 belgi, harf va raqam. Saqlansa, foydalanuvchining boshqa sessiyalari yopiladi. Parol jurnalga yozilmaydi.</small>
              <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn" disabled={busy === "cred"}>Saqlash</button></div>
            </form>
          )}
        </Modal>
      )}
      {warnOpus && (
        <Modal title="Opus tanlansinmi?" onClose={() => setWarnOpus(null)}>
          <p style={{ margin: 0 }}><b>{warnOpus.agent}</b> uchun Opus: sifat yuqoriroq, lekin obuna limiti ~5× tez tugaydi va AI ulushi og&apos;irligi 5×.</p>
          <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
            <button className="btn ghost" onClick={() => setWarnOpus(null)}>Bekor qilish</button>
            <button className="btn" onClick={async () => { const a = warnOpus.agent; setWarnOpus(null); await run("m", () => setAgentModel(a, "opus")); }}>Ha, Opus</button>
          </div>
        </Modal>
      )}
      {restore && (
        <Modal title="Zaxiradan tiklash" onClose={() => setRestore(false)}>
          <form className="grid" style={{ gap: 12 }} onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const x = await run("restore", () => restoreAction(fd, String(fd.get("confirm")))); if (x.ok) setRestore(false); }}>
            <div className="notice bad">Hozirgi barcha ma&apos;lumot zaxiradagisi bilan almashtiriladi. Oldin avtomatik nusxa olinadi.</div>
            <input type="file" name="file" accept="application/json" required aria-label="Zaxira fayli" />
            <div className="field"><label htmlFor="rc">Tasdiqlash uchun TIKLASH deb yozing</label><input id="rc" name="confirm" className="input" autoComplete="off" /></div>
            <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn bad" disabled={busy === "restore"}>Tiklash</button></div>
          </form>
        </Modal>
      )}
    </div>
  );
}
