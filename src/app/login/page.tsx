import { redirect } from "next/navigation";
import { homePath } from "@/lib/ui-flags";
import { currentUser } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import LoginForm from "./form";
import LangSwitch from "@/app/lang-switch";
import { cookies } from "next/headers";

export default async function LoginPage() {
  await ensureSeed();
  if (await currentUser()) redirect(homePath());
  return (
    <div className="login">
      <div style={{ position: "fixed", top: 14, right: 14 }}><LangSwitch lang={(await cookies()).get("lang")?.value ?? "uz"} /></div>
      <LoginForm />
    </div>
  );
}
