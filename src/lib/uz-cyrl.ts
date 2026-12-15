/**
 * D10.1: o'zbek kirill interfeysi. Lotin yozuvidagi o'zbekcha matnni kirillga o'giradi
 * (rasmiy imlo; o'zlashma: tsi/tse→ци/це, ksiya→кция; moslik jadvali: o'→ў, g'→ғ, sh→ш, ch→ч, yo/yu/ya/ye→ё/ю/я/е, e→э so'z boshida va unlidan keyin, '→ъ).
 * Himoyalangan: havolalar, email, @handle, #hashtag, raqamli kodlar, KATTA qisqartmalar va brend/texnik so'zlar ro'yxati.
 */
const KEEP = new Set([
  "Content", "Lab", "Dashboard", "Pipeline", "Instagram", "Telegram", "Reels", "Stories", "Ctrl", "Direct", "Greenleaf", "Green", "Leaf",
  "Claude", "Whisper", "Opus", "Sonnet", "Haiku", "Meta", "Ads", "Facebook", "TikTok", "YouTube", "Google", "Canva", "Flow", "Veo",
  "ElevenLabs", "Playwright", "Chromium", "Chrome", "ffmpeg", "Prisma", "Next", "Lite", "LUFS", "Shift", "Enter", "Esc", "Tab",
  "uz", "ru", "en", "online", "offline", "email", "e-mail", "login", "sonnet", "opus", "haiku", "organic", "ad",
]);
const AP = /['’ʻ`‘]/;
const VOW = new Set(["a", "e", "i", "o", "u", "ў"]);
const ONE: Record<string, string> = {
  a: "а", b: "б", c: "ц", d: "д", e: "е", f: "ф", g: "г", h: "ҳ", i: "и", j: "ж", k: "к", l: "л", m: "м", n: "н", o: "о", p: "п",
  q: "қ", r: "р", s: "с", t: "т", u: "у", v: "в", w: "в", x: "х", y: "й", z: "з",
};
const YV: Record<string, string> = { o: "ё", u: "ю", a: "я", e: "е" };

function lowerWord(s: string) {
  let out = "", prev = "";
  for (let i = 0; i < s.length; ) {
    const c = s[i], n = s[i + 1] ?? "", n2 = s[i + 2] ?? "";
    let o: string, step = 1;
    if ((c === "o" || c === "g") && AP.test(n)) { o = c === "o" ? "ў" : "ғ"; step = 2; }
    else if (c === "t" && n === "s" && (n2 === "i" || n2 === "e")) { o = "ц"; step = 2; } // pozitsiya, kvitansiya emas — faqat ts+i/e
    else if (c === "k" && s.startsWith("siya", i + 1)) { o = "кц"; step = 2; } // instruksiya → инструкция
    else if (c === "s" && n === "h") { o = "ш"; step = 2; }
    else if (c === "c" && n === "h") { o = "ч"; step = 2; }
    else if (c === "y" && YV[n] && !(n === "o" && AP.test(n2))) { o = YV[n]; step = 2; }
    else if (c === "e") o = i === 0 || VOW.has(prev) ? "э" : "е";
    else if (AP.test(c)) o = i === 0 ? "" : "ъ";
    else o = ONE[c] ?? c;
    out += o; prev = o === "ў" ? "ў" : c;
    i += step;
  }
  return out;
}

export function cyrWord(w: string): string {
  if (KEEP.has(w) || /\d/.test(w)) return w;
  const letters = w.replace(/['’ʻ`‘]/g, "");
  if (letters === letters.toUpperCase()) return w; // SMM, AI, QA, PDF, UZ…
  if (/[a-z][A-Z]/.test(w)) return w; // camelCase / texnik nom
  const low = lowerWord(w.toLowerCase());
  return w[0] === w[0].toUpperCase() && w[0] !== w[0].toLowerCase() ? low[0].toUpperCase() + low.slice(1) : low;
}

const PROTECT = /(https?:\/\/\S+|www\.\S+|[\w.+-]+@[\w-]+\.[\w.]+|[@#][\w.]+|\b[\w-]+\.(?:png|jpe?g|webp|mp4|mov|pdf|zip|json|md|db|ps1|html)\b|\b[\w-]+\.(?:com|uz|ru|net|org|io|ai|me|systems|app|dev)\b\S*|\b\d+[A-Za-z]+\d*\b|\b[A-Za-z]+\d+\w*\b)/;
const WORD = /[A-Za-z]+(?:['’ʻ`‘][A-Za-z]+)*(?:(?<=[oOgG])['’ʻ`‘])?/g;

/** Matnni kirillga o'giradi; o'zgarmasa null */
export function toCyr(raw: string): string | null {
  if (!/[A-Za-z]/.test(raw)) return null;
  const out = raw.split(PROTECT).map((part, i) => (i % 2 ? part : part.replace(WORD, cyrWord))).join("");
  return out === raw ? null : out;
}
