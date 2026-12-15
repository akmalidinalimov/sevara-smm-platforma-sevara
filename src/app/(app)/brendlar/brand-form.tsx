"use client";
import { useActionState, useState } from "react";
import Modal from "@/components/modal";
import { createBrand, updateBrand } from "@/app/brand-actions";

export type BrandSettings = {
  id: number; name: string; description: string; contentLang: string; contractFee: number; contractCurrency: string;
  type: string; paymentDay: number; reelsProd: string; clientApproval: boolean; team: string[];
};

/** S2 "Yangi brend" (V1, V2, V4) va brend sozlamalari (turi, to'lov kuni, mijoz tasdig'i, jamoa, reels turi) */
export function BrandForm({ brand, onClose }: { brand?: BrandSettings; onClose: () => void }) {
  const action = brand ? updateBrand.bind(null, brand.id) : createBrand;
  const [st, act, pending] = useActionState(action, null);
  if (st?.ok) setTimeout(onClose, 600);
  return (
    <Modal title={brand ? "Brend sozlamalari" : "Yangi brend"} onClose={onClose}>
      <form action={act} className="grid" style={{ gap: 12 }}>
        <div className="field">
          <label htmlFor="bn">Nomi</label>
          <input id="bn" name="name" className="input" required minLength={2} maxLength={60} defaultValue={brand?.name} placeholder="Masalan: Bahor kafesi" autoFocus />
        </div>
        <div className="field">
          <label htmlFor="bd">Qisqa tavsif</label>
          <textarea id="bd" name="description" className="input" maxLength={300} rows={2} style={{ minHeight: 60 }} defaultValue={brand?.description} />
        </div>
        <div className="g3" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <div className="field">
            <label htmlFor="bl">Kontent tili</label>
            <select id="bl" name="contentLang" className="input" defaultValue={brand?.contentLang ?? "uz"}>
              <option value="uz">uz</option><option value="ru">ru</option><option value="uz+ru">uz+ru</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="bc">Shartnoma narxi (oyiga)</label>
            <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
              <input id="bc" name="contractFee" className="input" type="number" min={0} max={10000000000} step={1} defaultValue={brand?.contractFee ?? 0} />
              <select name="contractCurrency" aria-label="Shartnoma valyutasi" className="input" style={{ width: 90 }} defaultValue={brand?.contractCurrency ?? "UZS"}>
                <option value="UZS">so&apos;m</option><option value="USD">$</option>
              </select>
            </div>
          </div>
        </div>
        {brand && <Extra b={brand} />}
        {!brand && <p className="muted small" style={{ margin: 0 }}>Oylik paket standart: 8 post/karusel, 4 reels, 12 stories — keyin Brand Kit tabida o&apos;zgartiriladi.</p>}
        {st?.error && <div className="err">{st.error}</div>}
        {st?.msg && <div className="notice ok">{st.msg}</div>}
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn ghost" onClick={onClose}>Bekor qilish</button>
          <button className="btn" disabled={pending}>{pending ? "Saqlanmoqda…" : "Saqlash"}</button>
        </div>
      </form>
    </Modal>
  );
}

function Extra({ b }: { b: BrandSettings }) {
  return (
    <>
      <div className="g3">
        <div className="field">
          <label htmlFor="bt">Brend turi</label>
          <select id="bt" name="type" className="input" defaultValue={b.type}>
            <option value="client">Mijoz</option><option value="internal">Ichki (agentlikniki)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="bp">To&apos;lov kuni (1–28)</label>
          <input id="bp" name="paymentDay" className="input" type="number" min={1} max={28} defaultValue={b.paymentDay} />
        </div>
        <div className="field">
          <label htmlFor="br">Reels standart turi</label>
          <select id="br" name="reelsProd" className="input" defaultValue={b.reelsProd}>
            <option value="motion">Motion video</option><option value="filmed">Syomka</option>
          </select>
        </div>
      </div>
      <label className="check">
        <input type="checkbox" name="clientApproval" defaultChecked={b.clientApproval} />
        <span><b>Mijoz tasdig&apos;i havola orqali</b><br /><small className="muted">O&apos;chiq bo&apos;lsa ichki tasdiqdan keyin to&apos;g&apos;ridan-to&apos;g&apos;ri &quot;Tasdiqlandi&quot;</small></span>
      </label>
      <div className="field">
        <label htmlFor="btm">Jamoa (mas&apos;ullar, vergul bilan)</label>
        <input id="btm" name="team" className="input" defaultValue={b.team.join(", ")} placeholder="Malika (menejer), Jasur (dizayner)" />
      </div>
    </>
  );
}

export function NewBrandButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>+ Yangi brend</button>
      {open && <BrandForm onClose={() => setOpen(false)} />}
    </>
  );
}

export function SettingsButton({ brand }: { brand: BrandSettings }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn ghost sm" onClick={() => setOpen(true)}>⚙ Sozlamalar</button>
      {open && <BrandForm brand={brand} onClose={() => setOpen(false)} />}
    </>
  );
}
