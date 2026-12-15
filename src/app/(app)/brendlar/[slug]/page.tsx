import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { listProducts } from "@/lib/products";
import { parseKit } from "@/lib/brands";
import { fmtInt } from "@/lib/fmt";
import { cookies } from "next/headers";
import { displayCur, monthFinance } from "@/lib/finance";
import { show } from "@/lib/finance-core";
import { tashkentToday } from "@/lib/agent/chain";
import Products from "./products";
import Files from "./files";
import { InstructionTab, KnowledgeTab } from "./text-tabs";
import KitTab from "./kit";
import { SettingsButton } from "../brand-form";
import BrandMenu from "../brand-menu";
import AuditTab, { type AuditResult } from "./audit";
import { parseRubrics } from "@/lib/m11";

export const dynamic = "force-dynamic";

const TABS = [
  ["files", "📄 Ma'lumot fayllari"],
  ["instr", "✍ Instruksiya"],
  ["kit", "🎨 Brand Kit"],
  ["kb", "📘 Bilim bazasi"],
  ["products", "🛍 Mahsulotlar"],
  ["audit", "🔎 Profil auditi"],
] as const;

const som = (n: number) => fmtInt(n) + " so'm";

export default async function BrandPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ tab?: string; new?: string }> }) {
  const user = await requireUser();
  const { slug } = await params;
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab! : "files";
  const brand = await db.brand.findUnique({ where: { slug } });
  if (!brand) notFound();
  const kit = parseKit(brand.kitJson, brand.name);
  const fin = await monthFinance(tashkentToday().slice(0, 7));
  const fr = fin.rows.find((r) => r.brandId === brand.id);
  const finShort = fr ? show(brand.type === "internal" ? fr.expense : fr.profit, displayCur((await cookies()).get("cur")?.value), fin.rate) : "—";
  const sites = JSON.parse(brand.productSites || "[]") as string[];
  const team = JSON.parse(brand.team || "[]") as string[];

  return (
    <>
      <div className="row muted small" style={{ marginBottom: 10 }}>
        <Link href="/brendlar">← Brendlar</Link>
      </div>
      {sp.new && <div className="notice ok" style={{ marginBottom: 14 }}>Brend yaratildi. Endi ma&apos;lumot fayllarini yuklang.</div>}
      {brand.status === "archived" && <div className="notice" style={{ marginBottom: 14 }}>Brend arxivda: agentlar bu brend uchun ishlamaydi. Ma&apos;lumotlar saqlangan.</div>}
      <div className="card bhead">
        <span className="logo" style={{ background: brand.logoPath ? "#fff" : kit.colors.primary }}>
          {brand.logoPath ? <img src={`/media/${brand.logoPath}`} alt="logo" /> : kit.monogram}
        </span>
        <div style={{ minWidth: 0 }}>
          <div className="muted small" style={{ fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase" }}>Brend profili</div>
          <h1>{brand.name}</h1>
          {brand.kitStatus === "temporary" && <span className="badge" data-testid="kit-temp" style={{ background: "#e2e8f0", color: "#4a5568" }}>Vizual: Sevaradan kutilmoqda</span>}
          {brand.description && <div className="muted small">{brand.description}</div>}
        </div>
        <div className="stats">
          <div><small>Kontent tili</small><b>{brand.contentLang}</b></div>
          <div><small>Turi</small><b>{brand.type === "internal" ? "Ichki" : "Mijoz"}</b></div>
          <div><small>Shartnoma</small><b>{brand.type === "internal" ? "—" : (brand.contractCurrency === "USD" ? "$" + brand.contractFee : som(brand.contractFee))}</b></div>
          <Link href={`/analitika?brand=${brand.slug}`} data-testid="brand-fin"><small>{brand.type === "internal" ? "Xarajat (oy)" : "Foyda (oy)"} →</small><b>{finShort}</b></Link>
          <div><small>Mijoz tasdig&apos;i</small><b>{brand.clientApproval ? "Havola orqali" : "Yo'q"}</b></div>
          <div><small>Paket / oy</small><b>{brand.pkgPosts} · {brand.pkgReels} · {brand.pkgStories}</b></div>
          <Link href={`/analitika?tab=maqsadlar&brand=${brand.slug}`} data-testid="brand-goals"><small>Maqsadlar →</small><b>+ Maqsad qo&apos;shish</b></Link>
          <Link href={`/studio/savolnoma?brand=${brand.slug}`} data-testid="brand-q"><small>Brend savolnomasi →</small><b>DNK · 7 qadam</b></Link>{/* v2.7-port P1 */}
        </div>
        <div className="row" style={{ marginLeft: "auto" }}>
          <SettingsButton
            brand={{
              id: brand.id, name: brand.name, description: brand.description, contentLang: brand.contentLang, contractFee: brand.contractFee, contractCurrency: brand.contractCurrency,
              type: brand.type, paymentDay: brand.paymentDay, reelsProd: brand.reelsProd, clientApproval: brand.clientApproval, team,
            }}
          />
          <BrandMenu id={brand.id} name={brand.name} status={brand.status} isAdmin={user.role === "admin"} />
        </div>
      </div>

      <nav className="tabs">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/brendlar/${slug}?tab=${k}`} className={tab === k ? "on" : ""} scroll={false}>{l}</Link>
        ))}
      </nav>

      {tab === "files" && <Files brandId={brand.id} slug={slug} />}
      {tab === "instr" && <InstructionTab brandId={brand.id} initial={brand.instructionMd} updatedAt={brand.updatedAt.toISOString()} />}
      {tab === "kit" && (
        <KitTab
          brandId={brand.id}
          name={brand.name}
          initial={kit}
          logo={brand.logoPath ? `/media/${brand.logoPath}` : null}
          pkg={{ posts: brand.pkgPosts, reels: brand.pkgReels, stories: brand.pkgStories }}
        />
      )}
      {tab === "kb" && (
        <KnowledgeTab
          brandId={brand.id}
          slug={slug}
          initial={brand.knowledgeMd}
          updatedAt={brand.kbUpdatedAt?.toISOString() ?? null}
          history={(await db.knowledgeHistory.findMany({ where: { brandId: brand.id }, orderBy: { id: "desc" }, take: 20, select: { id: true, createdAt: true, contentMd: true } })).map((h) => ({
            id: h.id, at: h.createdAt.toISOString(), lines: h.contentMd.split("\n").length,
          }))}
        />
      )}
      {tab === "audit" && await (async () => {
        const last = await db.profileAudit.findFirst({ where: { brandId: brand.id }, orderBy: { id: "desc" } });
        const run = await db.agentRun.findFirst({ where: { brandId: brand.id, purpose: "audit" }, orderBy: { id: "desc" } });
        const shots = await db.mediaAsset.findMany({ where: { brandId: brand.id, type: "profile_shot" }, orderBy: { id: "asc" } });
        return (
          <AuditTab
            brandId={brand.id}
            ig={brand.igHandle}
            shots={shots.map((m) => ({ id: m.id, url: `/media/${m.path}` }))}
            audit={last ? { id: last.id, at: new Date(+last.createdAt + 5 * 3600e3).toISOString().slice(0, 16).replace("T", " "), mode: last.mode, result: JSON.parse(last.resultJson) as AuditResult } : null}
            run={run && run.id > (last?.runId ?? 0) ? { status: run.status, progress: run.progress, stage: run.stage, error: run.errorMessage } : null}
            rubrics={parseRubrics(brand.rubricsJson)}
          />
        );
      })()}
      {tab === "products" && (
        <>
          <p className="sub">
            Faqat rasm yuklang (bir nechtasini birdan ham bo&apos;ladi). AI nomni yorliqdan o&apos;qiydi, tavsifni{" "}
            {sites.length ? <>rasmiy saytdan ({sites.join(", ")})</> : "sizning matningizdan"} manba bilan oladi va fonni Brand Kit&apos;ga moslaydi.
          </p>
          <Products brandId={brand.id} initial={await listProducts(brand.id)} />
        </>
      )}
    </>
  );
}
