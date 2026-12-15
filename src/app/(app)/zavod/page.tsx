import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSetting } from "@/lib/factory/core";
import { tabs as bankTabs } from "./bank-tab";
import { tabs as ishlabTabs } from "./ishlab-tab";
import { tabs as learnTabs } from "./learn-tab";
import { tabs as yordamchiTabs } from "./yordamchi-tab";
import SettingsForm, { LabSkillsForm } from "./settings-form";
import { zavodFlags } from "@/lib/agent/paths";
import type { ZavodTab } from "./types";
import "./zavod.css";
import TabScroll from "./tab-scroll";

// v2.5 dizayn: chiziqli ikonlar (tab kaliti bo'yicha), emoji yorliqdan olib tashlanadi
const IC: Record<string, string> = {
  bank: "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.6.6 1 1.4 1 2.5h6c0-1.1.4-1.9 1-2.5A6 6 0 0 0 12 3z",
  seriyalar: "M12 3 3 8l9 5 9-5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5",
  tahlil: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  hafta: "M4 6h16v14H4zM4 10h16M9 3v4M15 3v4M8 14h2M14 14h2M8 17h2",
  ishlab: "M3 20V9l5 3V9l5 3V5h4l1 15H3zM7 16h2M12 16h2",
  natija: "M3 17l6-6 4 4 8-8M15 7h6v6",
  trener: "M12 4 2 9l10 5 10-5-10-5zM6 11v5c3 2 9 2 12 0v-5",
  yordamchi: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z",
  sozlama: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4",
};
const Ic = ({ k }: { k: string }) => <svg className="zi" viewBox="0 0 24 24" aria-hidden="true"><path d={IC[k] ?? IC.bank} /></svg>;
const plain = (l: string) => l.replace(/^[^\p{L}]+/u, "");

export const dynamic = "force-dynamic";

const settingsTab: ZavodTab = {
  key: "sozlama", label: "⚙️ Sozlama", order: 99,
  render: async ({ brand }) => {
    const s = await getSetting(brand.id);
    const runs = await db.agentRun.findMany({ where: { brandId: brand.id, purpose: { startsWith: "cf-" } }, orderBy: { id: "desc" }, take: 12 });
    return (
      <div className="grid">
        <SettingsForm brandId={brand.id} enabled={s.enabled} autopilot={s.autopilot} bankTarget={s.bankTarget} />
        <LabSkillsForm on={zavodFlags().labSkills} />
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Zavod jurnali</h3>
          {runs.length === 0 ? <p className="muted">Hali ish bo&apos;lmagan.</p> : (
            <div className="grid" style={{ gap: 6 }} data-testid="zavod-log">
              {runs.map((r) => (
                <div key={r.id} className="row small" style={{ justifyContent: "space-between" }}>
                  <span><b>{r.agent}</b> · {new Date(+r.createdAt + 5 * 3600e3).toISOString().slice(0, 16).replace("T", " ")}</span>
                  <span className={`badge ${r.status === "succeeded" ? "ok" : r.status === "failed" ? "bad" : "run"}`} title={r.errorMessage ?? ""}>{r.status === "succeeded" ? "tayyor" : r.status === "failed" ? "xato" : r.stage ?? r.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  },
};

export default async function Zavod({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser();
  const sp = await searchParams;
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true } });
  if (!brands.length) return <><h1>🏭 Kontent zavodi</h1><div className="card">Faol brend yo&apos;q.</div></>;
  const brand = brands.find((b) => b.slug === sp.brand) ?? brands[0];
  const all = [...bankTabs, ...ishlabTabs, ...learnTabs, ...yordamchiTabs, settingsTab].sort((a, b) => a.order - b.order);
  const tab = all.find((t) => t.key === sp.tab) ?? all[0];
  const s = await getSetting(brand.id);
  return (
    <div className="zv">
      <div className="zv-bg" aria-hidden="true"><i /><i /><i /></div>
      <section className="zv-hero">
        <h1><span className="zv-logo"><Ic k="ishlab" /></span>Kontent zavodi</h1>
        <p className="sub">Tahlil → g&apos;oyalar banki → 5 hook → ssenariy → tayyor kontent. Siz faqat 3 joyda tasdiqlaysiz: g&apos;oya, ssenariy, tayyor kontent.</p>
        <div className="chips" style={{ marginBottom: 0 }}>
          {brands.map((b) => <Link key={b.id} href={`/zavod?brand=${b.slug}&tab=${tab.key}`} className={`chip ${b.id === brand.id ? "on" : ""}`} data-testid="zavod-brand">{b.name}</Link>)}
        </div>
      </section>
      {!s.enabled && <div className="notice bad" style={{ margin: "10px 0" }} data-testid="zavod-off">Bu brendda Kontent zavodi o&apos;chirilgan. Sozlama tabida yoqing.</div>}
      <nav className="tabs zv-tabs" data-testid="zavod-tabs">
        {all.map((t) => <Link key={t.key} href={`/zavod?brand=${brand.slug}&tab=${t.key}`} className={t.key === tab.key ? "on" : ""}><Ic k={t.key} />{plain(t.label)}</Link>)}
      </nav>
      <TabScroll k={tab.key} />
      <div className="zv-view" key={`${brand.id}-${tab.key}`}>{await tab.render({ brand, sp })}</div>
    </div>
  );
}
