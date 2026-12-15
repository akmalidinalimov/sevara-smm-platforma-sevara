export const FORMAT: Record<string, string> = { post: "Post", carousel: "Karusel", reels: "Reels", stories: "Stories" };
export const FORMAT_IC: Record<string, string> = { post: "🖼", carousel: "🎠", reels: "🎬", stories: "⭕" };
export const STATUS: Record<string, string> = {
  idea: "G'oya", draft: "Qoralama", in_review: "Ichki tasdiq", client_review: "Mijozda",
  changes_requested: "Tuzatish kerak", approved: "Tasdiqlandi", published: "Joylandi",
};
// S6 holat ranglari
export const STATUS_COLOR: Record<string, string> = {
  idea: "#9aa79a", draft: "#3b7be0", in_review: "#e2b300", client_review: "#14a3a3",
  changes_requested: "#e8731c", approved: "#1f9d17", published: "#7c4dcc",
};
export const PURPOSE: Record<string, string> = { awareness: "Qamrov", engagement: "Faollik", conversion: "Sotuv" };
export const MONTHS = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentyabr", "Oktyabr", "Noyabr", "Dekabr"];
export const monthName = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
export const shiftMonth = (m: string, d: number) => {
  const [y, mo] = m.split("-").map(Number);
  const t = new Date(Date.UTC(y, mo - 1 + d, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
};
