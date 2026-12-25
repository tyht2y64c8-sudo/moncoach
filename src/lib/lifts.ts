export const LIFTS = { muscle_up: "Muscle-up", traction: "Traction", dips: "Dips", squat: "Squat" } as const;
export type Lift = keyof typeof LIFTS;
export const LIFT_KEYS = Object.keys(LIFTS) as Lift[];
export type LiftRecord = { id: string; lift: Lift; kg: number; achieved_on: string | null; note: string };
export type Goal = { lift: Lift; kg: number };
export type Attempt = { lift: Lift; n: number; kg: number | null; good: boolean | null };
export type Maxes = Partial<Record<Lift, number>>;

/** Catégories de poids FNSL. */
export const WEIGHT_CLASSES = ["-66 kg", "-73 kg", "-80 kg", "-87 kg", "-94 kg", "-101 kg", "+101 kg"];

/** Catégorie d'un athlète : celle fixée par le coach, sinon celle de son dernier poids noté. */
export function weightClass(setting = "", kg?: number): string {
  if (setting) return setting;
  if (kg === undefined) return "";
  return WEIGHT_CLASSES.find((c) => c.startsWith("-") && kg <= Number(c.slice(1, -3))) ?? WEIGHT_CLASSES.at(-1)!;
}

export const round25 = (kg: number) => Math.round(kg / 2.5) * 2.5;
export const num = (kg: number) => kg.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

export function maxes(records: LiftRecord[]): Maxes {
  const m: Maxes = {};
  for (const r of records) m[r.lift] = Math.max(m[r.lift] ?? 0, Number(r.kg));
  return m;
}
export const total = (m: Maxes) => LIFT_KEYS.reduce((s, l) => s + (m[l] ?? 0), 0);

/** Essais conseillés à partir du max : ouverture sûre, 2e solide, 3e pour le record. */
export const suggested = (max: number) => {
  const open = round25(max * 0.9), second = Math.max(open + 2.5, round25(max * 0.96));
  return [open, second, Math.max(second + 2.5, (Math.floor(max / 2.5) + 1) * 2.5)];
};
/** Montée en charge vers une barre cible. bar = poids de la barre vide (0 pour le lesté). */
export function warmup(target: number, bar = 0) {
  return [[0, 5], [0.42, 3], [0.63, 2], [0.79, 1], [0.89, 1]]
    .map(([p, reps]) => ({ kg: Math.max(bar, round25(target * p)), reps }))
    .filter((s, i, all) => s.kg < target && (i === 0 || s.kg > all[i - 1].kg));
}
/** Total d'une feuille de match : meilleur essai réussi par mouvement. */
export function bestAttempts(list: Attempt[]): Maxes {
  const m: Maxes = {};
  for (const a of list) if (a.good && a.kg !== null) m[a.lift] = Math.max(m[a.lift] ?? 0, Number(a.kg));
  return m;
}
