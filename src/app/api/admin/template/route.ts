import { currentUser } from "@/lib/auth";
import { templateExport } from "@/lib/backup";

/** Sozlamalar shabloni eksport — faqat Admin */
export async function GET() {
  const u = await currentUser();
  if (!u || u.role !== "admin") return new Response("Faqat administrator", { status: 403 });
  return new Response(await templateExport(u.id), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="ai-smm-sozlamalar-shablon.json"`, "Cache-Control": "no-store" },
  });
}
