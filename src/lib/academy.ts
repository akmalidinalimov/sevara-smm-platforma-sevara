/** F61 (D70): Jamoa akademiyasi — yorliqlar va R27 */
export const LESSON_KINDS: [string, string][] = [["lesson", "Dars"], ["task", "Vazifa"], ["script", "Skript"]];
export const MEMBER_STAGES: [string, string][] = [["new", "Yangi"], ["learning", "O'qiyapti"], ["active", "Faol"], ["leader", "Lider"]];
export const KIND_LABEL = Object.fromEntries(LESSON_KINDS);
export const STAGE_LABEL = Object.fromEntries(MEMBER_STAGES);

export function parseDone(s: string): number[] {
  try { const a = JSON.parse(s); return Array.isArray(a) ? a.filter((x) => Number.isInteger(x)) : []; } catch { return []; }
}

/** R27: o'tilgan ready darslar ÷ ready darslar × 100 (butun); ready 0 → null ("—") */
export function progressOf(done: number[], readyIds: number[]): number | null {
  if (!readyIds.length) return null;
  const n = readyIds.filter((id) => done.includes(id)).length;
  return Math.round((n / readyIds.length) * 100);
}

/** R27: a'zolar progressi o'rtachasi (butun); a'zo yoki ready dars yo'q → null */
export function avgProgress(members: { doneJson: string }[], readyIds: number[]): number | null {
  if (!members.length || !readyIds.length) return null;
  const s = members.reduce((a, m) => a + (progressOf(parseDone(m.doneJson), readyIds) ?? 0), 0);
  return Math.round(s / members.length);
}
