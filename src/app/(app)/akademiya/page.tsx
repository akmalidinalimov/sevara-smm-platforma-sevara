import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tashkentToday } from "@/lib/agent/chain";
import { KIND_LABEL, avgProgress, parseDone, progressOf } from "@/lib/academy";
import LessonView from "./lesson";
import Team from "./team";

export const dynamic = "force-dynamic";

export default async function Akademiya({ searchParams }: { searchParams: Promise<{ tab?: string; lesson?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const tab = sp.tab === "jamoa" ? "jamoa" : "darslar";
  const lessons = await db.lesson.findMany({ orderBy: [{ sort: "asc" }, { id: "asc" }] });
  const members = await db.teamMember.findMany({ orderBy: [{ startDate: "desc" }, { id: "desc" }] });
  const readyIds = lessons.filter((l) => l.status === "ready").map((l) => l.id);
  const avg = avgProgress(members, readyIds);
  const sel = tab === "darslar" ? lessons.find((l) => String(l.id) === sp.lesson) ?? null : null;
  const run = sel?.runId ? await db.agentRun.findUnique({ where: { id: sel.runId } }) : null;
  return (
    <>
      <h1>🎓 Jamoa akademiyasi</h1>
      <p className="sub">Jamoaga yangi qo&apos;shilgan ayollar uchun &quot;7 kunlik start&quot;: har kuni bitta qisqa dars va bitta vazifa. Darslarni Telegram&apos;ga nusxa qilib yuborasiz.</p>
      <div className="tabs" style={{ marginTop: 6 }}>
        <Link href="/akademiya?tab=darslar" className={tab === "darslar" ? "on" : ""} data-testid="tab-lessons">📚 Darslar</Link>
        <Link href="/akademiya?tab=jamoa" className={tab === "jamoa" ? "on" : ""} data-testid="tab-team">👩‍👩‍👧 Jamoa</Link>
      </div>
      <div className="kpis" style={{ marginBottom: 14 }}>
        <div><span className="muted small">Tayyor darslar</span><br /><b data-testid="ak-ready">{readyIds.length}/{lessons.length}</b></div>
        <div><span className="muted small">Jamoa a&apos;zolari</span><br /><b data-testid="ak-members">{members.length}</b></div>
        <div><span className="muted small">O&apos;rtacha progress</span><br /><b data-testid="ak-avg">{avg == null ? "—" : `${avg}%`}</b></div>
      </div>
      {tab === "darslar" ? (
        <div className={sel ? "two" : ""} style={sel ? { alignItems: "start" } : undefined}>
          <div className="card">
            <h3 style={{ marginTop: 0 }}>7 kunlik start</h3>
            <table className="tbl cards" data-testid="lessons">
              <thead><tr><th>Kun</th><th>Nomi</th><th>Turi</th><th>Daqiqa</th><th>Holat</th></tr></thead>
              <tbody>
                {lessons.map((l) => (
                  <tr key={l.id} data-testid="lesson-row" data-status={l.status} style={sel?.id === l.id ? { background: "var(--accent-soft, #eaf7e6)" } : undefined}>
                    <td>{l.day}</td>
                    <td><Link href={`/akademiya?tab=darslar&lesson=${l.id}`} data-testid="lesson-open"><span data-notr>{l.title}</span></Link></td>
                    <td>{KIND_LABEL[l.kind] ?? l.kind}</td>
                    <td>{l.minutes}</td>
                    <td><span className={`badge ${l.status === "ready" ? "ok" : ""}`}>{l.status === "ready" ? "Tayyor" : "Qoralama"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sel && (
            <LessonView
              key={sel.id + ":" + +sel.updatedAt}
              l={{ id: sel.id, day: sel.day, title: sel.title, kind: sel.kind, outline: sel.outline, bodyMd: sel.bodyMd, task: sel.task, questions: JSON.parse(sel.questionsJson || "[]") as string[], minutes: sel.minutes, status: sel.status }}
              run={run && run.status !== "succeeded" ? { status: run.status, progress: run.progress, stage: run.stage, error: run.errorMessage } : null}
            />
          )}
        </div>
      ) : (
        <Team
          today={tashkentToday()}
          lessons={lessons.filter((l) => l.status === "ready").map((l) => ({ id: l.id, day: l.day, title: l.title }))}
          members={members.map((m) => { const d = parseDone(m.doneJson); return { id: m.id, name: m.name, startDate: m.startDate, stage: m.stage, done: d, pct: progressOf(d, readyIds) }; })}
        />
      )}
    </>
  );
}
