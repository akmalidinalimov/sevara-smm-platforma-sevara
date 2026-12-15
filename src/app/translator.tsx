"use client";
import { useLayoutEffect } from "react";
import { RU_EXACT, RU_PAT, MON_UZ, MON_RU_GEN, DAYS_RU } from "@/lib/i18n-ru";
import { toCyr } from "@/lib/uz-cyrl";

/**
 * D10: interfeys tili ru. Sahifa o'zbekcha render qilinadi, bu komponent ko'rinadigan matn va
 * placeholder/title/aria-label'larni lug'at bo'yicha almashtiradi (MutationObserver bilan — yangi
 * render ham). Foydalanuvchi/agent kontenti ([data-notr], input/textarea qiymatlari) tegilmaydi.
 */
const PATS = RU_PAT.map(([s, r]) => [new RegExp(s), r] as const);
const MON_RE = new RegExp(`^(\\d{1,2})-(${MON_UZ.join("|")})(?:, (${Object.keys(DAYS_RU).join("|")}))?$`, "i");
const MY_RE = /^(Yanvar|Fevral|Mart|Aprel|May|Iyun|Iyul|Avgust|Sentyabr|Oktyabr|Noyabr|Dekabr) (\d{4})$/;
const MON_NOM = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
const UZ_MON = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];

let MODE: "ru" | "uzc" = "ru";
/** joriy rejim bo'yicha: ru = lug'at, uzc = lotin → kirill */
function T(raw: string): string | null { return MODE === "uzc" ? toCyr(raw) : tr(raw); }

export function tr(raw: string): string | null {
  if (raw.includes("\n") && raw.trim().includes("\n")) {
    const parts = raw.split("\n").map((l) => tr(l) ?? l);
    const j = parts.join("\n");
    return j === raw ? null : j;
  }
  const t = raw.trim().replace(/\s+/g, " ");
  if (!t || !/[a-zA-Z]/.test(t)) return null;
  let out: string | null = RU_EXACT[t] ?? null;
  if (out == null) for (const [re, r] of PATS) if (re.test(t)) { out = t.replace(re, r); break; }
  if (out?.startsWith("@WD ")) { const [d, rest] = out.slice(4).split(", "); out = `${DAYS_RU[d.toLowerCase()].replace(/^./, (c) => c.toUpperCase())}, ${rest}`; }
  if (out == null) {
    let m = t.match(MON_RE);
    if (m) out = `${m[1]} ${MON_RU_GEN[MON_UZ.indexOf(m[2].toLowerCase())]}${m[3] ? ", " + DAYS_RU[m[3].toLowerCase()] : ""}`;
    else if ((m = t.match(MY_RE))) out = `${MON_NOM[UZ_MON.indexOf(m[1])]} ${m[2]}`;
  }
  // umumiy: "1 200 000 so'm", "3 ta"
  const base = out ?? t;
  const g = base.replace(/(\d)\s?so'm\b/g, "$1 сум").replace(/^(\d+) ta\b/, "$1 шт.");
  if (g !== base) out = g;
  if (out == null || out === t) return null;
  const lead = raw.match(/^\s*/)![0], tail = raw.match(/\s*$/)![0];
  return lead + out + tail;
}

const SKIP = "script,style,textarea,code,pre,[data-notr],[contenteditable],.caption,.md";
const ATTRS = ["placeholder", "title", "aria-label"];

// Hydration buzilmasin: React hali "jonlantirmagan" (fiber yo'q) elementga tegmaymiz — keyinroq qayta urinamiz
const pending = new Set<Node>();
let timer: ReturnType<typeof setTimeout> | null = null;
const hydrated = (e: Element | null) => !!e && Object.keys(e).some((k) => k.startsWith("__reactFiber$"));
function later(n: Node) {
  pending.add(n);
  if (!timer) timer = setTimeout(flush, 60);
}
let tries = 0;
function flush() {
  timer = null;
  const list = [...pending]; pending.clear();
  for (const n of list) if (n.isConnected) walk(n);
  if (pending.size && ++tries < 200) timer = setTimeout(flush, 60);
}

function walk(root: Node) {
  if (root.nodeType === 3) { fixText(root as Text); return; }
  if (!(root instanceof Element)) return;
  if (root.matches("textarea,input,select")) { fixAttrs(root); return; }
  if (root.closest(SKIP)) return;
  fixAttrs(root);
  const it = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      if (!(n instanceof Element) || !n.matches(SKIP)) return NodeFilter.FILTER_ACCEPT;
      if (n.matches("textarea")) fixAttrs(n);
      return NodeFilter.FILTER_REJECT;
    },
  });
  let n: Node | null;
  while ((n = it.nextNode())) { if (n.nodeType === 3) fixText(n as Text); else fixAttrs(n as Element); }
}
function fixText(n: Text) {
  const p = n.parentElement;
  if (!p || p.closest(SKIP)) return;
  if (!hydrated(p)) { later(n); return; }
  const v = T(n.nodeValue ?? "");
  if (v != null && v !== n.nodeValue) n.nodeValue = v;
}
function fixAttrs(e: Element) {
  if (!hydrated(e)) { if (ATTRS.some((a) => e.hasAttribute(a))) later(e); return; }
  for (const a of ATTRS) { const v = e.getAttribute(a); if (v) { const t = T(v); if (t != null && t !== v) e.setAttribute(a, t); } }
  if (e instanceof HTMLInputElement && (e.type === "submit" || e.type === "button") && e.value) { const t = T(e.value); if (t) e.value = t; }
}

export default function Translator({ mode = "ru" }: { mode?: "ru" | "uzc" }) {
  MODE = mode;
  useLayoutEffect(() => {
    const titleT = T(document.title); if (titleT) document.title = titleT;
    walk(document.body);
    document.documentElement.setAttribute("data-tr", "1");
    const mo = new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === "characterData") fixText(m.target as Text);
        else if (m.type === "attributes") fixAttrs(m.target as Element);
        else m.addedNodes.forEach(walk);
      }
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    // React native dialog'lari (confirm) uchun
    const oc = window.confirm.bind(window);
    window.confirm = (msg?: string) => oc(T(String(msg ?? "")) ?? msg);
    return () => { mo.disconnect(); window.confirm = oc; };
  }, []);
  return null;
}
