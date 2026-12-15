import { requireUser } from "@/lib/auth";
import { logout } from "../actions";
import Nav from "./nav";
import { ensureContracts } from "@/lib/finance";
import { tashkentToday } from "@/lib/agent/chain";
import { waitOf } from "@/lib/stats";
import { db } from "@/lib/db";
import TopBar from "./topbar";
import CmdK from "./cmdk";
import MobileBar from "./mobile-bar";
import LabelTables from "./label-tables";
import AssistantFab from "./zavod/assistant-fab"; // Kontent zavodi (v2.4)
import SubNav from "./studio/sub-nav";
import { uiFlags } from "@/lib/ui-flags";
import "./studio/studio.css";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { getPrefs } from "@/lib/settings";
import { seedOnce } from "@/lib/seed";
import StudioHero from "./studio/hero"; // v2.7-port P4: interaktiv sarlavha foni
import { HEAD_FONTS, studioUi } from "@/lib/studio-ui";
import "@fontsource/manrope/500.css";
import "@fontsource/manrope/600.css";
import "@fontsource/manrope/700.css";
import "@fontsource/manrope/800.css";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await seedOnce();
  const user = await requireUser();
  const today = tashkentToday();
  await ensureContracts(today); // R18: oy boshida avto shartnoma yozuvi (idempotent)
  const prefs = await getPrefs(user.id);
  const cur = (await cookies()).get("cur")?.value === "USD" ? "USD" : "UZS";
  const [w, notes, unread, running] = await Promise.all([
    waitOf(today),
    db.notification.findMany({ where: { userId: user.id }, orderBy: { id: "desc" }, take: 15 }),
    db.notification.count({ where: { userId: user.id, readAt: null } }),
    db.agentRun.count({ where: { status: "running" } }),
  ]);
  const review = w.blocks.find((b) => b.key === "review")?.rows.length ?? 0;
  const ui = uiFlags();
  const sui = ui.studio ? await studioUi(user.id) : null;
  const hf = HEAD_FONTS.find((f) => f.v === sui?.headFont)?.css ?? '"Manrope"';
  return (
    <div className="shell" data-ui={ui.studio ? "studio" : undefined} style={ui.studio ? ({ "--st-hf": `${hf},"Work Sans",system-ui,sans-serif` } as React.CSSProperties) : undefined}>
      {ui.studio && <div className="st-bg" aria-hidden="true"><i /><i /><i /></div>}
      <aside className="side">
        <div className="brandmark">
          <span className="mono">SS</span>
          <b>Sevara Shuhratbekovna SMM agentligi</b>
        </div>
        <Suspense><Nav remember={prefs.remember} hidden={ui.hidden} studio={ui.studio} /></Suspense>
        <div className="foot">
          <a href={ui.studio ? "/studio/profil" : "/sozlamalar?tab=profil"} className="me">
            <span className="avatar">{prefs.avatarPath ? <img src={`/media/${prefs.avatarPath}`} alt="" /> : user.name.slice(0, 1)}</span>
            <span>{user.name}<br /><small style={{ opacity: 0.75 }}>{prefs.title || (user.role === "admin" ? "Admin" : "Rahbar")}</small></span>
          </a>
          <form action={logout}><button style={{ width: "100%" }}>Chiqish</button></form>
        </div>
      </aside>
      <main className="page">
        <TopBar waiting={w.total} unread={unread} quiet={isQuiet(prefs)} cmdK={prefs.cmdK && !ui.studio} studio={ui.studio} lang={prefs.lang} notes={notes.map((n) => ({ id: n.id, kind: n.kind, text: n.text, link: n.link, read: !!n.readAt, createdAt: n.createdAt.toISOString() }))} />
        {ui.studio && <StudioHero />}
        {ui.studio && <Suspense><SubNav /></Suspense>}
        {children}
      </main>
      <MobileBar review={review} running={running} hidden={ui.hidden} studio={ui.studio} />
      <AssistantFab />
      <LabelTables />
      <CmdK enabled={prefs.cmdK && !ui.studio} isAdmin={user.role === "admin"} mode={prefs.mode} cur={cur} />
    </div>
  );
}

/** Jim rejim: hozir belgilangan soatlar ichidami (Toshkent) */
function isQuiet(p: { quietOn: boolean; quietFrom: string; quietTo: string }) {
  if (!p.quietOn) return false;
  const t = new Date(Date.now() + 5 * 3600e3);
  const m = t.getUTCHours() * 60 + t.getUTCMinutes();
  const [fh, fm] = p.quietFrom.split(":").map(Number), [th, tm] = p.quietTo.split(":").map(Number);
  const f = fh * 60 + fm, to = th * 60 + tm;
  return f <= to ? m >= f && m < to : m >= f || m < to;
}
