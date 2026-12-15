"use client";
import { useId, useState } from "react";
import Link from "next/link";
import YordamchiChat from "../../zavod/yordamchi-chat";
import type { ChatState } from "@/app/zavod-yordamchi-actions";
import { Ico } from "../icons";

/** Yordamchi chizig'i (manba): bosilsa mavjud Yordamchi suhbati shu kartada ochiladi; mikrofon — ovozli g'oya */
export function AssistBar(p: { brandId: number; brandName: string; slug: string; initial: ChatState; sub: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={`st-w st-asst ${open ? "open" : ""}`} data-testid="st-assist">
      <div className="abar">
        <button type="button" className="hd" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id} data-testid="st-assist-open">
          <span className="av"><Ico n="chat" /></span>
          <span className="tx"><b>Yordamchi</b><small>{p.sub}</small></span>
        </button>
        <Link href={`/zavod?brand=${p.slug}&tab=yordamchi`} className="rb" aria-label="Ovozli g'oya" title="Ovozli g'oya"><Ico n="mic" s="s" /></Link>
        <button type="button" className="rb dk" onClick={() => setOpen(!open)} aria-label="Yordamchi" aria-expanded={open}><Ico n="down" s="s" /></button>
      </div>
      {open && <div id={id} className="chat"><YordamchiChat key={p.brandId} brandId={p.brandId} brandName={p.brandName} initial={p.initial} /></div>}
    </div>
  );
}

/** "Butun jamoani ko'rish" — yig'iladigan qism */
export function Expand({ label, testid, children }: { label: string; testid: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      {open && <div id={id} className="st-exp">{children}</div>}
      <button type="button" className={`st-more ${open ? "on" : ""}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id} data-testid={testid}><Ico n="down" s="xs" />{label}</button>
    </>
  );
}
