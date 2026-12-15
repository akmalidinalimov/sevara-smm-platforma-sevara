/** Brauzerga ham kerak bo'lgan sozlama ro'yxatlari (server importlarisiz) */
export const THEMES = [
  { v: "greenleaf", l: "Greenleaf", c: ["#0f1d0c", "#1DBD10", "#f3f7f2"] },
  { v: "okean", l: "Okean", c: ["#0b2a3a", "#0EA5C6", "#f1f7fa"] },
  { v: "premium", l: "Premium qora-oltin", c: ["#111111", "#C9A44C", "#f6f4ef"] },
  { v: "minimal", l: "Minimal", c: ["#ffffff", "#222222", "#f6f6f6"] },
  { v: "pastel", l: "Pastel", c: ["#3b2d63", "#9B7BEA", "#f8f5fd"] },
  { v: "terrakota", l: "Terrakota", c: ["#3a1f14", "#C8643B", "#faf5f1"] },
] as const;
export const FONTS_UI = [
  { v: "worksans", l: "Work Sans" }, { v: "inter", l: "Inter" }, { v: "montserrat", l: "Montserrat" }, { v: "system", l: "Tizim" },
] as const;
export const ALLOWED_MODELS = ["sonnet", "opus", "haiku"] as const;
