/** v2.7-port P7: Bosh vidjeti "Umumiy studiya" — jarayondagi ishlar, uslublar, yuklamalar (hamma brendlar) */
import Link from "next/link";
import { db } from "@/lib/db";
import { registerWidget } from "@/lib/widgets";
import { US_TOOLS } from "@/lib/umumiy/core";

async function UmumiyWidget() {
  const [act, done, styles, assets] = await Promise.all([
    db.mjJob.count({ where: { status: { in: ["queued", "running"] } } }),
    db.mjJob.count({ where: { status: "done", tool: { in: US_TOOLS } } }),
    db.usStyle.count(),
    db.mjAsset.count(),
  ]);
  return (
    <Link href="/studio/umumiy" className="st-w" data-testid="st-w-umumiy" style={{ textDecoration: "none", color: "inherit", display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ fontWeight: 700 }}>✦ Umumiy studiya</div>
      <div style={{ fontSize: 22, fontWeight: 800 }}><span data-testid="st-w-umumiy-act">{act}</span> jarayonda · <span>{done}</span> tayyor</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        <span className="st-tag">Uslublar: {styles}</span><span className="st-tag">Yuklamalar: {assets}</span>
      </div>
    </Link>
  );
}

registerWidget({ id: "umumiy", name: "Umumiy studiya", desc: "Hamma brendlar: navbat, uslublar, yuklamalar", icon: "spark", sizes: ["s", "m", "l"], def: "m", render: () => <UmumiyWidget /> });
