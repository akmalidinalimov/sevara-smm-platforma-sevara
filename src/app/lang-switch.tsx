"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLang } from "@/app/settings-actions";

/** D10: UZ | ЎЗ | RU almashtirgich (yuqorida, login sahifasida ham) */
export default function LangSwitch({ lang }: { lang: string }) {
  const r = useRouter();
  const [pending, start] = useTransition();
  const pick = (l: string) => l !== lang && start(async () => { await setLang(l); window.location.reload(); r.refresh(); });
  return (
    <span className="langsw" data-notr data-testid="langsw" aria-busy={pending}>
      <button className={lang === "uz" ? "on" : ""} onClick={() => pick("uz")} aria-pressed={lang === "uz"}>UZ</button>
      <button className={lang === "uzc" ? "on" : ""} onClick={() => pick("uzc")} aria-pressed={lang === "uzc"} title="Ўзбекча (кирилл)">ЎЗ</button>
      <button className={lang === "ru" ? "on" : ""} onClick={() => pick("ru")} aria-pressed={lang === "ru"}>RU</button>
    </span>
  );
}
