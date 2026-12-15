import { CHAIN_MAP, MEMBER } from "@/lib/jamoa/rules";
import { codeRevision } from "@/lib/jamoa/health";

/** v2.7-port P6: Tizim → kod versiyasi va zanjir xaritasi (kim nimani o'qiydi/yozadi, kimga uzatadi) */
export default function HealthCard() {
  const r = codeRevision();
  return (
    <div className="card grid" style={{ gap: 10, marginTop: 16 }} data-testid="jm-health-card">
      <h2 style={{ margin: 0 }}>Tizim holati</h2>
      <div className="row small" style={{ gap: 14, flexWrap: "wrap" }}>
        <span>Kod versiyasi: <b data-testid="jm-rev">{r.rev}</b> ({r.source === "git" ? "git" : "paket versiyasi"})</span>
        <span>Server ishga tushgan: <b>{new Date(new Date(r.at).getTime() + 5 * 3600e3).toISOString().slice(0, 16).replace("T", " ")}</b></span>
        <span>Ichki jadval: <b>{process.env.FACTORY_SCHEDULER === "0" ? "o'chiq" : "yoqiq"}</b></span>
      </div>
      <h3 style={{ margin: "6px 0 0" }}>Zanjir xaritasi</h3>
      <div style={{ overflowX: "auto" }}>
        <table className="table small" data-testid="jm-chain-map">
          <thead><tr><th>Bo&apos;g&apos;in</th><th>O&apos;qiydi</th><th>Yozadi</th><th>Uzatadi</th><th>Kod</th></tr></thead>
          <tbody>{CHAIN_MAP.map((l) => <tr key={l.id}><td><b>{MEMBER.get(l.id)?.name ?? l.id}</b></td><td>{l.reads}</td><td>{l.writes}</td><td>{l.to}</td><td><code>{l.code}</code></td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
