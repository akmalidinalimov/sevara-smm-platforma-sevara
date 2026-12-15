"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/settings";
import { HIDEABLE, setUiFlags } from "@/lib/ui-flags";

/** Studiya rejimi (yangi ko'rinish) yoki eski ko'rinish */
export async function setStudioMode(on: boolean) {
  const u = await requireUser();
  setUiFlags({ studio: !!on });
  await audit(u.name, "ui_studio", null, on ? "on" : "off");
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Menyudan yashiriladigan bo'limlar (sahifalar o'chmaydi, manzil bilan ochiladi) */
export async function setHiddenSections(hidden: string[]) {
  const u = await requireUser();
  const ok = hidden.filter((h) => HIDEABLE.some((x) => x.href === h));
  setUiFlags({ hidden: ok });
  await audit(u.name, "ui_hidden", null, ok.join(",") || "-");
  revalidatePath("/", "layout");
  return { ok: true };
}
