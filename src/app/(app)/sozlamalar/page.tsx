import Link from "next/link";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tashkentToday } from "@/lib/agent/chain";
import { shiftMonth } from "@/lib/labels";
import { agentModels, getPrefs, getSys } from "@/lib/settings";
import HealthCard from "./health-card"; // v2.7-port P6
import { getSetting, rates } from "@/lib/finance";
import { displayCur } from "@/lib/finance";
import { ViewTab, MoneyTab, ProfileTab, WorkTab } from "./tabs";
import SystemTab from "./system";

export const dynamic = "force-dynamic";

const TABS = [
  { v: "korinish", l: "🎨 Ko'rinish" },
  { v: "valyuta", l: "💱 Til va valyuta" },
  { v: "profil", l: "👤 Profil" },
  { v: "ish", l: "🗓 Ish tartibi" },
  { v: "tizim", l: "🛠 Tizim", admin: true },
];

/** S12 Sozlamalar (D48, F49) — har o'zgarish darhol saqlanadi */
import UiSettings from "../studio/ui-settings";
import { HIDEABLE, uiFlags } from "@/lib/ui-flags";

export default async function Settings({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const isAdmin = user.role === "admin";
  const tabs = TABS.filter((t) => !t.admin || isAdmin);
  const ui = uiFlags();
  const tab = tabs.find((t) => t.v === sp.tab)?.v ?? "korinish";
  const prefs = await getPrefs(user.id);
  const sys = await getSys();
  const month = tashkentToday().slice(0, 7);

  return (
    <>
      <h1>Sozlamalar</h1>
      <p className="sub">Har o&apos;zgarish darhol qo&apos;llanadi va saqlanadi. Brendlar kontenti doim o&apos;z Brand Kit&apos;ida — platforma mavzusi unga ta&apos;sir qilmaydi.</p>
      <div className="tabs" role="tablist">
        {tabs.map((t) => <Link key={t.v} href={`/sozlamalar?tab=${t.v}`} className={tab === t.v ? "on" : ""} data-tab={t.v}>{t.l}</Link>)}
      </div>
      {tab === "korinish" && <UiSettings studio={ui.studio} hidden={ui.hidden} all={HIDEABLE} />}
      {tab === "korinish" && <ViewTab p={{ theme: prefs.theme, mode: prefs.mode, font: prefs.font, size: prefs.size, density: prefs.density, contrast: prefs.contrast, motion: prefs.motion, mentor: prefs.mentor }} />}
      {tab === "valyuta" && (
        <MoneyTab
          lang={prefs.lang}
          cur={displayCur((await cookies()).get("cur")?.value)}
          months={[5, 4, 3, 2, 1, 0].map((i) => shiftMonth(month, -i))}
          rates={(await rates()).map((r) => ({ month: r.month, rate: r.rate }))}
        />
      )}
      {tab === "profil" && <ProfileTab name={user.name} title={prefs.title} avatar={prefs.avatarPath} role={isAdmin ? "Admin" : "Rahbar"} login={user.login} />}
      {tab === "ish" && (
        <WorkTab
          pkg={sys.pkg} nightFrom={sys.nightFrom} nightTo={sys.nightTo}
          p={{ notifReview: prefs.notifReview, notifOk: prefs.notifOk, notifBad: prefs.notifBad, quietOn: prefs.quietOn, quietFrom: prefs.quietFrom, quietTo: prefs.quietTo, remember: prefs.remember, cmdK: prefs.cmdK }}
        />
      )}
      {tab === "tizim" && isAdmin && (
        <SystemTab
          sys={{ runLimit: sys.runLimit, aiCost: sys.aiCost }}
          used={await db.agentRun.count({ where: { createdAt: { gte: new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1) - 5 * 3600e3) } } })}
          claude={{ mode: process.env.ANTHROPIC_API_KEY ? "api_key" : "subscription", hasKey: !!process.env.ANTHROPIC_API_KEY, last: safeJson(await getSetting("claude_ping", "")) }}
          models={await agentModels()}
          users={(await db.user.findMany({ orderBy: { id: "asc" }, select: { id: true, login: true, name: true, role: true, status: true } }))}
          sessions={(await db.session.findMany({ where: { expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" }, include: { user: { select: { login: true, name: true } } } })).map((s) => ({ id: s.id, login: s.user.login, name: s.user.name, createdAt: s.createdAt.toISOString(), current: false }))}
          log={(await db.auditLog.findMany({ orderBy: { id: "desc" }, take: 15 })).map((l) => ({ id: l.id, actor: l.actor, action: l.action, target: l.target, detail: l.detail, at: l.createdAt.toISOString() }))}
          currentSession={(await cookies()).get("sid")?.value ?? ""}
        />
      )}
      {tab === "tizim" && isAdmin && <HealthCard />}
    </>
  );
}

function safeJson(s: string): { ok: boolean; at: string; detail: string } | null {
  try { return s ? JSON.parse(s) : null; } catch { return null; }
}
