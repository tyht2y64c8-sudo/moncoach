import { type Maxes, type Lift, num, round25 } from "./lifts";

// Lecture des formats écrits par le coach dans « Séries », « Reps » et « Charge ».
type Planned = { sets: number; reps: string; load: string; exercises?: { lift?: Lift | null } };

/** « 1 EMOM » : une série par minute. */
export const isEmom = (e: Planned) => /\bemom\b/i.test(e.reps);
/** « Libre » : l'élève ajoute autant de séries qu'il veut. */
export const isFree = (e: Planned) => /^\s*libre\s*$/i.test(e.reps);

/** « 5 / 3 / 1 » avec 3 séries : une valeur par série. Sinon null. */
function perSet(value: string, sets: number) {
  const list = value.split("/").map((v) => v.trim());
  return sets > 1 && list.length === sets ? list : null;
}

/** « 80 % » ou « 70 / 80 / 90 % » : pourcentage du max de l'élève. */
const PERCENT = /^\s*\d+(?:[.,]\d+)?\s*%?(?:\s*\/\s*\d+(?:[.,]\d+)?\s*%?)*\s*%\s*$/;
export const isPercent = (load: string) => PERCENT.test(load);
/** Convertit un pourcentage en kilos, arrondis à 2,5 kg. null si le max est inconnu. */
export function percentToKg(load: string, max?: number) {
  if (!isPercent(load) || !max) return null;
  return `${load.replace(/%/g, "").split("/").map((v) => num(round25((max * parseFloat(v.trim().replace(",", "."))) / 100))).join(" / ")} kg`;
}
const maxOf = (e: Planned, m?: Maxes) => (e.exercises?.lift ? m?.[e.exercises.lift] : undefined);

/** Valeurs à préremplir pour la série n (à partir de 1). kg null = pas de charge chiffrée. */
export function target(e: Planned, n: number, m?: Maxes) {
  const full = percentToKg(e.load, maxOf(e, m)) ?? e.load;
  const reps = perSet(e.reps, e.sets)?.[n - 1] ?? e.reps, load = perSet(full, e.sets)?.[n - 1] ?? full;
  return {
    reps: /^\d+/.exec(reps.trim())?.[0] ?? "",
    kg: /^\s*\+?\s*(\d+(?:[.,]\d+)?)\s*(?:kg)?\s*(?:\(.*\))?\s*$/i.exec(load)?.[1].replace(".", ",") ?? null,
    // Poids du corps ou pourcentage sans max connu : on ne préremplit pas avec l'ancienne charge.
    blank: /^\s*(pdc|poids (de|du) corps)\b/i.test(load) || isPercent(load),
  };
}

export function prescription(e: Planned, m?: Maxes) {
  const what = isFree(e) ? "Libre"
    : isEmom(e) ? `EMOM ${e.sets} min · ${e.reps.replace(/\bemom\b/i, "").trim() || "1"} par minute`
    : perSet(e.reps, e.sets) ? `${e.reps} reps` : `${e.sets} × ${e.reps || "—"}`;
  const kg = percentToKg(e.load, maxOf(e, m));
  return [what, kg ? `${kg} (${e.load.trim()})` : e.load].filter(Boolean).join(" · ");
}

/** Augmente les charges chiffrées d'une prescription (« +10 kg », « 100 / 110 kg »). Le reste ne change pas. */
export function bump(load: string, kg: number) {
  if (!/^\s*\+?\s*\d+(?:[.,]\d+)?(?:\s*\/\s*\+?\s*\d+(?:[.,]\d+)?)*\s*(?:kg)?\s*(?:\(.*\))?\s*$/i.test(load)) return load;
  const [, main, tail] = /^([^(]*)(.*)$/.exec(load)!;
  return main.replace(/\d+(?:[.,]\d+)?/g, (v) => num(Math.max(0, parseFloat(v.replace(",", ".")) + kg))) + tail;
}
