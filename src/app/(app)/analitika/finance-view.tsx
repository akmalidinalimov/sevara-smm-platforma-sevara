"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Modal from "@/components/modal";
import { show, toSom, type Cur } from "@/lib/finance-core";
import { fmtInt } from "@/lib/fmt";
import {
  addExpense, addIncome, addStaff, deleteExpense, deleteIncome, deleteStaff, recordContract, saveAiCost, saveRate,
  setDisplayCurrency, toggleIncomePaid, updateExpense, updateIncome, updateStaff,
} from "@/app/finance-actions";

type Res = { ok?: boolean; error?: string; msg?: string };

export function CurToggle({ cur }: { cur: Cur }) {
  const r = useRouter();
  const set = async (c: Cur) => { await setDisplayCurrency(c); r.refresh(); };
  return (
    <div className="seg" role="group" aria-label="Ko'rsatish valyutasi">
      <button className={cur === "UZS" ? "on" : ""} onClick={() => set("UZS")}>so&apos;m</button>
      <button className={cur === "USD" ? "on" : ""} onClick={() => set("USD")}>$</button>
    </div>
  );
}

function useMsg() {
  const [m, setM] = useState<{ t: string; bad?: boolean } | null>(null);
  const show = (r: Res) => setM(r.error ? { t: r.error, bad: true } : { t: r.msg ?? "Saqlandi." });
  const el = m ? <span role="status" className="small" style={{ color: m.bad ? "var(--bad)" : "var(--accent-d, #2a6b24)" }}>{m.t}</span> : null;
  return { show, el, clear: () => setM(null) };
}

export function RateForm({ month, rate, fallback }: { month: string; rate: number | null; fallback: number | null }) {
  const r = useRouter();
  const { show: say, el } = useMsg();
  return (
    <form
      className="row card"
      style={{ gap: 8, padding: "8px 12px" }}
      action={async (fd) => { const x = await saveRate(month, String(fd.get("rate"))); say(x); if (x.ok) r.refresh(); }}
    >
      <label htmlFor="rate" className="small" style={{ fontWeight: 600 }}>1 $ =</label>
      <input id="rate" name="rate" className="input" style={{ width: 110 }} inputMode="numeric" defaultValue={rate ?? ""} placeholder={fallback ? String(fallback) : "masalan 12850"} />
      <span className="small">so&apos;m</span>
      <button className="btn sm">Saqlash</button>
      {!rate && <small className="muted">{fallback ? `Bu oy kursi yo'q — oldingi oy kursi ${fmtInt(fallback)} ishlatilmoqda` : "Kurs kiritilmagan"}</small>}
      {el}
    </form>
  );
}

export function AiCostForm({ value }: { value: number }) {
  const r = useRouter();
  const { show: say, el } = useMsg();
  return (
    <form
      className="row card"
      style={{ gap: 8, padding: "8px 12px" }}
      action={async (fd) => { const x = await saveAiCost(String(fd.get("ai"))); say(x); if (x.ok) r.refresh(); }}
    >
      <label htmlFor="ai" className="small" style={{ fontWeight: 600 }}>AI obuna (oyiga)</label>
      <input id="ai" name="ai" className="input" style={{ width: 130 }} inputMode="numeric" defaultValue={value} />
      <span className="small">so&apos;m</span>
      <button className="btn sm ghost">Saqlash</button>
      <small className="muted">brendlarga agent ishlari og&apos;irligi bo&apos;yicha bo&apos;linadi</small>
      {el}
    </form>
  );
}

type Income = { id: number; type: string; typeLabel: string; note: string; amount: number; currency: string; status: string; dueDate: string | null; paidDate: string | null; auto: boolean };
type Expense = { id: number; category: string; note: string; amount: number; currency: string };
type Staff = { id: number; personName: string; role: string; hours: number; rate: number; currency: string };
const CAT: Record<string, string> = { ai: "AI (qo'shimcha)", ads: "Reklama (agentlik puli)", ad_transit: "Tranzit — mijoz reklama budjeti", other: "Boshqa" };

function Own({ amount, currency, rate }: { amount: number; currency: string; rate: number | null }) {
  if (currency !== "USD") return <>{fmtInt(amount)} so&apos;m</>;
  return <>${fmtInt(amount)}{rate ? <><br /><small className="muted">≈ {fmtInt(toSom(amount, "USD", rate))} so&apos;m</small></> : null}</>;
}

function MoneyField({ amount, currency, label = "Summa", max = 10000000000 }: { amount?: number; currency?: string; label?: string; max?: number }) {
  return (
    <div className="field">
      <label htmlFor="amt">{label}</label>
      <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
        <input id="amt" name={label === "Stavka (soatiga)" ? "rate" : "amount"} className="input" type="number" min={0} max={max} step={1} required defaultValue={amount ?? ""} />
        <select name="currency" aria-label="Valyuta" className="input" style={{ width: 90 }} defaultValue={currency ?? "UZS"}>
          <option value="UZS">so&apos;m</option><option value="USD">$</option>
        </select>
      </div>
    </div>
  );
}

type Dlg =
  | { k: "income"; e?: Income } | { k: "expense"; e?: Expense } | { k: "staff"; e?: Staff }
  | { k: "del"; what: "income" | "expense" | "staff"; id: number; label: string } | null;

export function BrandLedger(p: {
  brand: { id: number; name: string; type: string }; month: string; today: string; cur: Cur; rate: number | null;
  ai: number; weight: number; contract: { fee: number; currency: string; day: number };
  incomes: Income[]; expenses: Expense[]; staff: Staff[];
}) {
  const r = useRouter();
  const [dlg, setDlg] = useState<Dlg>(null);
  const [busy, setBusy] = useState(false);
  const { show: say, el } = useMsg();
  const money = (n: number) => show(n, p.cur, p.rate);
  const run = async (fn: () => Promise<Res>) => {
    setBusy(true);
    const x = await fn();
    setBusy(false);
    say(x);
    if (!x.error) { setDlg(null); r.refresh(); }
    return x;
  };
  const hasContract = p.incomes.some((i) => i.type === "contract");
  const transit = p.expenses.filter((e) => e.category === "ad_transit");
  const manual = p.expenses.filter((e) => e.category !== "ad_transit");

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="row" style={{ minHeight: 22 }}>{el}</div>

      <div className="card" style={{ overflowX: "auto" }}>
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
          <h2 style={{ margin: 0 }}>Daromadlar</h2>
          <div className="row" style={{ gap: 8 }}>
            {p.brand.type === "client" && (
              <button
                className="btn sm"
                disabled={busy || p.contract.fee <= 0}
                title={p.contract.fee <= 0 ? "Shartnoma narxi 0 — brend sozlamalarida kiriting" : hasContract ? "Bu oy uchun allaqachon yozilgan" : ""}
                onClick={() => run(() => recordContract(p.brand.id, p.month))}
              >
                Shartnoma to&apos;lovini yozish{p.contract.fee > 0 ? ` (${p.contract.currency === "USD" ? "$" + fmtInt(p.contract.fee) : fmtInt(p.contract.fee) + " so'm"})` : ""}
              </button>
            )}
            <button className="btn sm ghost" onClick={() => setDlg({ k: "income" })}>+ Daromad qo&apos;shish</button>
          </div>
        </div>
        {p.incomes.length === 0 ? (
          <p className="muted">Bu oyda daromad yozuvi yo&apos;q.</p>
        ) : (
          <table className="tbl cards" data-testid="incomes">
            <thead><tr><th>Turi</th><th>Izoh</th><th className="num">Summa</th><th>Holat</th><th>Sana</th><th /></tr></thead>
            <tbody>
              {p.incomes.map((i) => {
                const overdue = i.status === "unpaid" && i.dueDate && i.dueDate < p.today;
                return (
                  <tr key={i.id} data-id={i.id}>
                    <td><b>{i.typeLabel}</b>{i.auto && <small className="muted"> · avto</small>}</td>
                    <td data-label="Izoh">{i.note || <span className="muted">—</span>}</td>
                    <td className="num" data-label="Summa"><Own amount={i.amount} currency={i.currency} rate={p.rate} /></td>
                    <td data-label="Holat">
                      <button
                        className="pill"
                        style={{ border: 0, cursor: "pointer", background: i.status === "paid" ? "#ecf9ea" : overdue ? "#fdecea" : "#fff8e6", color: i.status === "paid" ? "#2a6b24" : overdue ? "var(--bad)" : "#8a6100" }}
                        title="Bosib holatni almashtiring"
                        disabled={busy}
                        onClick={() => run(() => toggleIncomePaid(i.id, p.today))}
                      >
                        {i.status === "paid" ? "To'langan" : overdue ? "Kechikdi" : "To'lanmagan"}
                      </button>
                    </td>
                    <td data-label="Sana"><small>{i.status === "paid" ? i.paidDate ?? "—" : i.dueDate ? `muddat ${i.dueDate}` : "—"}</small></td>
                    <td className="num">
                      <button className="btn ghost sm" aria-label="Tahrirlash" onClick={() => setDlg({ k: "income", e: i })}>✎</button>{" "}
                      <button className="btn ghost sm" aria-label="O'chirish" onClick={() => setDlg({ k: "del", what: "income", id: i.id, label: i.typeLabel })}>🗑</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
          <h2 style={{ margin: 0 }}>Xarajatlar</h2>
          <button className="btn sm ghost" onClick={() => setDlg({ k: "expense" })}>+ Xarajat qo&apos;shish</button>
        </div>
        <table className="tbl cards" data-testid="expenses">
          <thead><tr><th>Kategoriya</th><th>Izoh</th><th className="num">Summa</th><th /></tr></thead>
          <tbody>
            <tr data-auto="ai">
              <td><b>AI obuna ulushi (avto)</b></td>
              <td data-label="Izoh"><small className="muted">Agent ishlari og&apos;irligi {fmtWeight(p.weight)} (opus×5, sonnet×1)</small></td>
              <td className="num" data-label="Summa" data-k="ai">{money(p.ai)}</td>
              <td />
            </tr>
            {manual.map((e) => (
              <tr key={e.id} data-id={e.id}>
                <td><b>{CAT[e.category]}</b></td>
                <td data-label="Izoh">{e.note || <span className="muted">—</span>}</td>
                <td className="num" data-label="Summa"><Own amount={e.amount} currency={e.currency} rate={p.rate} /></td>
                <td className="num">
                  <button className="btn ghost sm" aria-label="Tahrirlash" onClick={() => setDlg({ k: "expense", e })}>✎</button>{" "}
                  <button className="btn ghost sm" aria-label="O'chirish" onClick={() => setDlg({ k: "del", what: "expense", id: e.id, label: CAT[e.category] })}>🗑</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {transit.length > 0 && (
          <>
            <h3 style={{ margin: "14px 0 4px", fontSize: 15 }}>Tranzit (mijoz reklama puli) — foyda va xarajatga kirmaydi</h3>
            <table className="tbl cards" data-testid="transit">
              <tbody>
                {transit.map((e) => (
                  <tr key={e.id} data-id={e.id}>
                    <td><b>{CAT[e.category]}</b></td>
                    <td data-label="Izoh">{e.note || <span className="muted">—</span>}</td>
                    <td className="num" data-label="Summa"><Own amount={e.amount} currency={e.currency} rate={p.rate} /></td>
                    <td className="num">
                      <button className="btn ghost sm" aria-label="Tahrirlash" onClick={() => setDlg({ k: "expense", e })}>✎</button>{" "}
                      <button className="btn ghost sm" aria-label="O'chirish" onClick={() => setDlg({ k: "del", what: "expense", id: e.id, label: CAT[e.category] })}>🗑</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      <div className="card" style={{ overflowX: "auto" }}>
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
          <h2 style={{ margin: 0 }}>Xodim vaqti</h2>
          <button className="btn sm ghost" onClick={() => setDlg({ k: "staff" })}>+ Qo&apos;shish</button>
        </div>
        {p.staff.length === 0 ? (
          <p className="muted">Bu oyda xodim vaqti kiritilmagan.</p>
        ) : (
          <table className="tbl cards" data-testid="staff">
            <thead><tr><th>Ism</th><th>Rol</th><th className="num">Soat</th><th className="num">Stavka</th><th className="num">Summa</th><th /></tr></thead>
            <tbody>
              {p.staff.map((s) => (
                <tr key={s.id} data-id={s.id}>
                  <td><b>{s.personName}</b></td>
                  <td data-label="Rol">{s.role || <span className="muted">—</span>}</td>
                  <td className="num" data-label="Soat">{s.hours}</td>
                  <td className="num" data-label="Stavka"><Own amount={s.rate} currency={s.currency} rate={p.rate} /></td>
                  <td className="num" data-label="Summa">{money(Math.round(s.hours * toSom(s.rate, s.currency, p.rate)))}</td>
                  <td className="num">
                    <button className="btn ghost sm" aria-label="Tahrirlash" onClick={() => setDlg({ k: "staff", e: s })}>✎</button>{" "}
                    <button className="btn ghost sm" aria-label="O'chirish" onClick={() => setDlg({ k: "del", what: "staff", id: s.id, label: s.personName })}>🗑</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {dlg?.k === "income" && (
        <Modal title={dlg.e ? "Daromadni tahrirlash" : "Daromad qo'shish"} onClose={() => setDlg(null)}>
          <form className="grid" style={{ gap: 12 }} action={async (fd) => { await run(() => (dlg.e ? updateIncome(dlg.e.id, fd) : addIncome(p.brand.id, p.month, fd))); }}>
            <div className="field">
              <label htmlFor="it">Turi</label>
              <select id="it" name="type" className="input" defaultValue={dlg.e?.type ?? "extra"}>
                <option value="contract">Shartnoma</option>
                <option value="extra">Qo&apos;shimcha xizmat</option>
                <option value="ad_commission">Reklama komissiyasi</option>
              </select>
            </div>
            <MoneyField amount={dlg.e?.amount} currency={dlg.e?.currency} />
            <IncomeStatus e={dlg.e} today={p.today} />
            <div className="field"><label htmlFor="in">Izoh</label><input id="in" name="note" className="input" maxLength={200} defaultValue={dlg.e?.note ?? ""} /></div>
            <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn" disabled={busy}>Saqlash</button></div>
            {el}
          </form>
        </Modal>
      )}
      {dlg?.k === "expense" && (
        <Modal title={dlg.e ? "Xarajatni tahrirlash" : "Xarajat qo'shish"} onClose={() => setDlg(null)}>
          <form className="grid" style={{ gap: 12 }} action={async (fd) => { await run(() => (dlg.e ? updateExpense(dlg.e.id, fd) : addExpense(p.brand.id, p.month, fd))); }}>
            <div className="field">
              <label htmlFor="ec">Kategoriya</label>
              <select id="ec" name="category" className="input" defaultValue={dlg.e?.category ?? "other"}>
                <option value="ads">Reklama (agentlik puli)</option>
                <option value="ad_transit">Tranzit — mijoz reklama budjeti</option>
                <option value="ai">AI (qo&apos;shimcha xizmat)</option>
                <option value="other">Boshqa</option>
              </select>
              <small className="muted">Tranzit — mijoz bergan reklama puli: foyda va xarajatga kirmaydi, alohida ko&apos;rsatiladi.</small>
            </div>
            <MoneyField amount={dlg.e?.amount} currency={dlg.e?.currency} />
            <div className="field"><label htmlFor="en">Izoh</label><input id="en" name="note" className="input" maxLength={200} defaultValue={dlg.e?.note ?? ""} /></div>
            <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn" disabled={busy}>Saqlash</button></div>
            {el}
          </form>
        </Modal>
      )}
      {dlg?.k === "staff" && (
        <Modal title={dlg.e ? "Xodim vaqtini tahrirlash" : "Xodim vaqti"} onClose={() => setDlg(null)}>
          <form className="grid" style={{ gap: 12 }} action={async (fd) => { await run(() => (dlg.e ? updateStaff(dlg.e.id, fd) : addStaff(p.brand.id, p.month, fd))); }}>
            <div className="g3" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div className="field"><label htmlFor="sn">Ism</label><input id="sn" name="personName" className="input" required minLength={2} maxLength={60} defaultValue={dlg.e?.personName ?? ""} /></div>
              <div className="field"><label htmlFor="sr">Rol</label><input id="sr" name="role" className="input" maxLength={60} placeholder="mobilograf, dizayner…" defaultValue={dlg.e?.role ?? ""} /></div>
            </div>
            <div className="field"><label htmlFor="sh">Soat</label><input id="sh" name="hours" className="input" type="number" min={0.5} max={744} step={0.5} required defaultValue={dlg.e?.hours ?? ""} /></div>
            <MoneyField label="Stavka (soatiga)" amount={dlg.e?.rate} currency={dlg.e?.currency} max={10000000} />
            <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn" disabled={busy}>Saqlash</button></div>
            {el}
          </form>
        </Modal>
      )}
      {dlg?.k === "del" && (
        <Modal title="O'chirilsinmi?" onClose={() => setDlg(null)}>
          <p style={{ margin: 0 }}><b>{dlg.label}</b> — O&apos;chirilsinmi? Bu amalni qaytarib bo&apos;lmaydi.</p>
          <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
            <button className="btn ghost" onClick={() => setDlg(null)}>Bekor qilish</button>
            <button
              className="btn bad"
              disabled={busy}
              onClick={() => run(() => (dlg.what === "income" ? deleteIncome(dlg.id) : dlg.what === "expense" ? deleteExpense(dlg.id) : deleteStaff(dlg.id)))}
            >O&apos;chirish</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function IncomeStatus({ e, today }: { e?: Income; today: string }) {
  const [st, setSt] = useState(e?.status ?? "paid");
  return (
    <div className="g3" style={{ gridTemplateColumns: "1fr 1fr" }}>
      <div className="field">
        <label htmlFor="is">Holat</label>
        <select id="is" name="status" className="input" value={st} onChange={(x) => setSt(x.target.value)}>
          <option value="paid">To&apos;langan</option><option value="unpaid">To&apos;lanmagan</option>
        </select>
      </div>
      {st === "paid" ? (
        <div className="field"><label htmlFor="ip">To&apos;langan sana</label><input id="ip" name="paidDate" type="date" className="input" defaultValue={e?.paidDate ?? today} /></div>
      ) : (
        <div className="field"><label htmlFor="id">To&apos;lov muddati</label><input id="id" name="dueDate" type="date" className="input" defaultValue={e?.dueDate ?? ""} /></div>
      )}
      {st === "paid" && e?.dueDate && <input type="hidden" name="dueDate" value={e.dueDate} />}
    </div>
  );
}

function fmtWeight(w: number) {
  return Number.isInteger(w) ? String(w) : w.toFixed(2);
}
