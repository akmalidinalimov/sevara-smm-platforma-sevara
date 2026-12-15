import Link from "next/link";
import { registerWidget, type WidgetCtx } from "@/lib/widgets";
import { AG_IC } from "@/lib/studio";
import { MEMBER } from "@/lib/jamoa/rules";
import { feed } from "@/lib/jamoa/service";
import { Ico } from "../icons";
import { FeedLine } from "./jamoa-ui";
import "./jamoa.css";

/** v2.7-port P6: Bosh vidjeti «Jamoa lentasi» — barcha agentlarning oxirgi 5 hodisasi (yagona lenta) */
const ago = (t: number) => {
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  return m < 1 ? "hozirgina" : m < 60 ? `${m} daq oldin` : m < 1440 ? `${Math.floor(m / 60)} soat oldin` : `${Math.floor(m / 1440)} kun oldin`;
};
async function JamoaFeed({ ctx }: { ctx: WidgetCtx }) {
  const rows = await feed(ctx.brand ? [ctx.brand.id] : ctx.brands.map((b) => b.id), 5);
  return (
    <div className="st-w jm-w" data-testid="st-jamoa-feed">
      <div className="st-sec" style={{ margin: "0 0 6px" }}><h2 style={{ fontSize: 17 }}>Jamoa lentasi</h2><Link href={ctx.q("/studio/jamoa")}>Jamoa<Ico n="right" s="xs" /></Link></div>
      {rows.length === 0 && <p className="muted small" style={{ margin: 0 }}>Hali yozuv yo&apos;q — agentlar ishlaganda shu yerda ko&apos;rinadi.</p>}
      {rows.map((e) => <FeedLine key={e.key} e={{ key: e.key, name: MEMBER.get(e.member)?.name ?? e.agent, icon: AG_IC[e.agent] ?? MEMBER.get(e.member)?.icon ?? "user", event: e.event, text: e.text, when: ago(e.t), link: e.link ?? null }} />)}
    </div>
  );
}

registerWidget({ id: "jamoa", name: "Jamoa lentasi", desc: "Agentlarning oxirgi 5 hodisasi", icon: "layers", sizes: ["m", "l"], def: "m", defaultOn: true, render: (ctx) => <JamoaFeed ctx={ctx} /> });
