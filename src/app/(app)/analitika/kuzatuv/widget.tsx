import Link from "next/link";
import { registerWidget, type WidgetCtx } from "@/lib/widgets";
import { Ico } from "@/app/(app)/studio/icons";
import { kzView } from "@/lib/kuzatuv-data";
import { nf } from "@/lib/kuzatuv";
import "./kuzatuv.css";

/** v2.7-port P5: Bosh vidjeti «Kuzatuv» — hisobotning eng muhim xulosasi va kuzatilayotgan akkauntlar soni */
async function Kuzatuv({ c }: { c: WidgetCtx }) {
  const b = c.brand ?? c.brands[0] ?? null;
  const href = b ? `/analitika?tab=kuzatuv&brand=${b.slug}` : "/analitika?tab=kuzatuv";
  const v = b ? await kzView(b.id) : null;
  const n = v?.accs.length ?? 0;
  const top = v?.report?.working[0] ?? null;
  const best = v?.stats.top[0] ?? null;
  return (
    <Link href={href} className="st-w kz-w" data-testid="kz-widget">
      <span className="st-wh"><span className="c"><Ico n="chart" s="xs" /></span>Kuzatuv</span>
      <span className="kz-w-n"><b data-testid="kz-w-count">{n}</b><small>{n ? "akkaunt kuzatilmoqda" : "akkaunt yo'q"}</small></span>
      {top ? <span className="kz-w-t" data-testid="kz-w-insight"><b>{top.title}</b><small>{top.text}</small></span>
        : best ? <span className="kz-w-t" data-testid="kz-w-insight"><b>@{best.handle}: {nf(best.views)} ko&apos;rish</b><small>{best.title || "Eng ko'p ko'rilgan video"}</small></span>
        : <span className="kz-w-t"><small>{n ? "Akkauntlarga ma'lumot kiriting — keyin Claude hisobot yozadi." : "Raqobatchi yoki namuna akkauntlarni qo'shing."}</small></span>}
    </Link>
  );
}

registerWidget({ id: "kuzatuv", name: "Kuzatuv", desc: "Raqobatchi akkauntlar: asosiy xulosa va soni", icon: "chart", sizes: ["s", "m", "l"], def: "m", render: (c) => <Kuzatuv c={c} /> });
