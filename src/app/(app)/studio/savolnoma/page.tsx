import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { brandDnk, getSetting, parseJson } from "@/lib/factory/core";
import { Ico } from "../icons";
import Wizard from "./wizard";
import "../p1.css";

export const dynamic = "force-dynamic";

/** v2.7-port P1: 7 qadamli brend savolnomasi (manba 28537fc) → DNK qoralamasi → Sevara saqlaydi; zanjirni yoqish / pauza */
export default async function Savolnoma({ searchParams }: { searchParams: Promise<{ brand?: string; new?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const brands = await db.brand.findMany({ where: { status: "active" }, orderBy: { id: "asc" }, select: { id: true, slug: true, name: true, igHandle: true, description: true } });
  const isNew = sp.new === "1";
  const brand = isNew ? null : brands.find((b) => b.slug === sp.brand) ?? null;
  let data = null;
  if (brand) {
    const p = await db.cfBrandProfile.findUnique({ where: { brandId: brand.id } });
    const run = await db.agentRun.findFirst({ where: { brandId: brand.id, purpose: "cf-dnk" }, orderBy: { id: "desc" }, select: { status: true, errorMessage: true } });
    const a = parseJson<Record<string, string>>(p?.answersJson, {});
    data = {
      id: brand.id, slug: brand.slug, answers: { name: brand.name, ...(brand.description ? { about: brand.description } : {}), ...(brand.igHandle ? { handle: "@" + brand.igHandle } : {}), ...a }, draft: p?.dnkDraft ?? "",
      dnk: brandDnk(brand.slug), dnkAt: p?.dnkAt ? p.dnkAt.toISOString().slice(0, 10) : null,
      running: run?.status === "queued" || run?.status === "running", failed: run?.status === "failed", enabled: (await getSetting(brand.id)).enabled,
    };
  }
  const q = (o: Record<string, string | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v) p.set(k, v); return `/studio/savolnoma?${p}`; };
  return (
    <div className="p1">
      <div className="st-seg">
        {brands.map((b) => <Link key={b.id} href={q({ brand: b.slug })} className={brand?.id === b.id ? "on" : ""}>{b.name}</Link>)}
        <Link href={q({ new: "1" })} className={isNew ? "on" : ""} data-testid="p1-q-new"><Ico n="plus" s="xs" /> Yangi brend</Link>
      </div>
      <div className="st-top"><div><small>Javoblar brend DNK&apos;siga aylanadi — zanjir shuni o&apos;qib yozadi</small><h1>Brend savolnomasi</h1></div></div>
      {!brand && !isNew ? <div className="st-empty" data-testid="p1-empty">Profilni tanlang yoki «Yangi brend»ni bosing.</div>
        : <Wizard key={brand?.id ?? "new"} data={data} />}
    </div>
  );
}
