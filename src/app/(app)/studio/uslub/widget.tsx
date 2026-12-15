/** v2.7-port P3: Bosh vidjeti "Uslub o'rgatish" — N shablon · M namuna, har kutubxona bo'yicha */
import Link from "next/link";
import { registerWidget, type WidgetCtx } from "@/lib/widgets";
import { kbCounts } from "@/lib/montaj/view";

async function UslubWidget({ ctx }: { ctx: WidgetCtx }) {
  const c = await kbCounts(ctx.brand?.id ?? null);
  return (
    <Link href={ctx.q("/studio/uslub")} className="st-w" data-testid="st-w-uslub" style={{ textDecoration: "none", color: "inherit", display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ fontWeight: 700 }}>Uslub o&apos;rgatish</div>
      <div style={{ fontSize: 22, fontWeight: 800 }} data-testid="st-w-uslub-n"><span>{c.templates}</span> shablon · <span>{c.samples}</span> namuna</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {c.by.map((b) => <span key={b.kind} className="st-tag">{b.name}: {b.templates}</span>)}
      </div>
    </Link>
  );
}

registerWidget({ id: "uslub", name: "Uslub o'rgatish", desc: "O'rganilgan shablonlar va namunalar soni", icon: "spark", sizes: ["s", "m", "l"], def: "m", render: (ctx) => <UslubWidget ctx={ctx} /> });
