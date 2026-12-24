import { addDays, mondayOf } from "./dates";
import { type Maxes, num, total } from "./lifts";

export type StatLog = { performed_on: string; finished_at: string | null; set_logs: { reps: number | null; load_kg: number | null; done: boolean }[] };
export type Badge = { id: string; mark: string; label: string; goal: number; value: number; unit: string };

const volume = (l: StatLog) => l.set_logs.reduce((s, x) => s + (x.done ? (x.reps ?? 0) * Number(x.load_kg ?? 0) : 0), 0);

/** Chiffres clés d'un élève à partir de ses séances terminées. */
export function stats(logs: StatLog[], now: string) {
  const done = logs.filter((l) => l.finished_at), monday = mondayOf(now);
  const active = new Set(done.map((l) => mondayOf(l.performed_on)));
  // La semaine en cours ne casse pas la série tant qu'elle n'est pas finie.
  let streak = 0;
  for (let w = active.has(monday) ? monday : addDays(monday, -7); active.has(w); w = addDays(w, -7)) streak++;
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(monday, (i - 7) * 7)).map((start) => ({
    start, kg: Math.round(done.filter((l) => mondayOf(l.performed_on) === start).reduce((s, l) => s + volume(l), 0)),
  }));
  return { sessions: done.length, streak, tonnes: done.reduce((s, l) => s + volume(l), 0) / 1000, weeks };
}

export function badges(s: { sessions: number; streak: number; tonnes: number }, m: Maxes): Badge[] {
  const t = total(m);
  return [
    ...[1, 10, 25, 50, 100].map((g) => ({ id: `s${g}`, mark: String(g), label: g === 1 ? "Première séance" : `${g} séances`, goal: g, value: s.sessions, unit: "séances" })),
    ...[4, 8, 12].map((g) => ({ id: `w${g}`, mark: `${g}s`, label: `${g} semaines d'affilée`, goal: g, value: s.streak, unit: "semaines" })),
    ...[10, 50, 100].map((g) => ({ id: `t${g}`, mark: `${g}t`, label: `${g} tonnes soulevées`, goal: g, value: s.tonnes, unit: "t" })),
    ...[200, 300, 400].map((g) => ({ id: `k${g}`, mark: String(g), label: `Total ${g} kg`, goal: g, value: t, unit: "kg" })),
  ];
}
export const badgeProgress = (b: Badge) => `${num(Math.min(b.goal, Math.floor(b.value * 10) / 10))} / ${b.goal} ${b.unit}`;
