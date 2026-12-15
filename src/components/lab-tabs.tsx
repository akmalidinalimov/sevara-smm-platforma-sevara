import Link from "next/link";

/** Content Lab (S4): Yaratish, Video montaj, Kutubxona — bitta bo'lim, uchta tab */
export default function LabTabs({ on }: { on: "yarat" | "montaj" | "kutubxona" }) {
  const T = [
    ["yarat", "/yarat", "✨ Yaratish"],
    ["montaj", "/montaj", "🎬 Video montaj"],
    ["kutubxona", "/kutubxona", "🗂 Kutubxona"],
    ["videomontaj", "/studio/videomontaj", "🎞 Videomontaj markazi"], // v2.7-port P3
  ] as const;
  return (
    <div style={{ marginBottom: 6 }} className="lab-tabs-w">
      <div className="muted small" style={{ fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase" }}>Content Lab</div>
      <nav className="tabs" data-testid="lab-tabs" style={{ marginTop: 8 }}>
        {T.map(([k, href, l]) => (
          <Link key={k} href={href} className={on === k ? "on" : ""}>{l}</Link>
        ))}
      </nav>
    </div>
  );
}
