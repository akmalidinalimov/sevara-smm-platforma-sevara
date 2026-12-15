"use server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSetting } from "@/lib/factory/core";
import { audit } from "@/lib/settings";
import { setZavodFlags } from "@/lib/agent/paths";

type Res = { ok?: boolean; error?: string; msg?: string };

/** Zavod sozlamasi (umumiy asos). Modul amallari alohida fayllarda: zavod-<modul>-actions.ts */
export async function saveZavodSetting(brandId: number, v: { enabled: boolean; autopilot: boolean; bankTarget: number }): Promise<Res> {
  const u = await requireUser();
  if (!Number.isInteger(v.bankTarget) || v.bankTarget < 10 || v.bankTarget > 200) return { error: "Bank maqsadi 10–200 oralig'ida bo'lsin" };
  await getSetting(brandId);
  await db.cfSetting.update({ where: { brandId }, data: { enabled: !!v.enabled, autopilot: !!v.autopilot, bankTarget: v.bankTarget } });
  await audit(u.name, "zavod_setting", String(brandId), JSON.stringify(v));
  return { ok: true };
}

/** 12–13-band: zavod standartlari (cf-ssenariy, cf-reel-standart, cf-karusel) Content Lab agentlariga ham — umumiy sozlama */
export async function saveLabSkills(on: boolean): Promise<Res> {
  const u = await requireUser();
  setZavodFlags({ labSkills: !!on });
  await audit(u.name, "zavod_lab_skills", null, on ? "on" : "off");
  return { ok: true };
}
