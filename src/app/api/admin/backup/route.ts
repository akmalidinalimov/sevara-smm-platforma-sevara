import { currentUser } from "@/lib/auth";
import { makeBackup, backupJson } from "@/lib/backup";
import { audit } from "@/lib/settings";

/** Zaxira yuklab olish — faqat Admin (D48) */
export async function GET() {
  const u = await currentUser();
  if (!u || u.role !== "admin") return new Response("Faqat administrator", { status: 403 });
  await makeBackup();
  await audit(u.login, "backup", null, "yuklab olindi");
  return new Response(await backupJson(), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="ai-smm-zaxira-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "no-store" },
  });
}
