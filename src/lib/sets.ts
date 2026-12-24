// Lecture des formats écrits par le coach dans « Séries », « Reps » et « Charge ».
type Planned = { sets: number; reps: string; load: string };

/** « 1 EMOM » : une série par minute. */
export const isEmom = (e: Planned) => /\bemom\b/i.test(e.reps);
/** « Libre » : l'élève ajoute autant de séries qu'il veut. */
export const isFree = (e: Planned) => /^\s*libre\s*$/i.test(e.reps);

/** « 5 / 3 / 1 » avec 3 séries : une valeur par série. Sinon null. */
function perSet(value: string, sets: number) {
  const list = value.split("/").map((v) => v.trim());
  return sets > 1 && list.length === sets ? list : null;
}

/** Valeurs à préremplir pour la série n (à partir de 1). kg null = pas de charge chiffrée. */
export function target(e: Planned, n: number) {
  const reps = perSet(e.reps, e.sets)?.[n - 1] ?? e.reps, load = perSet(e.load, e.sets)?.[n - 1] ?? e.load;
  return {
    reps: /^\d+/.exec(reps.trim())?.[0] ?? "",
    kg: /^\s*\+?\s*(\d+(?:[.,]\d+)?)\s*(?:kg)?\s*(?:\(.*\))?\s*$/i.exec(load)?.[1].replace(".", ",") ?? null,
    bodyweight: /^\s*(pdc|poids (de|du) corps)\b/i.test(load),
  };
}

export function prescription(e: Planned) {
  const what = isFree(e) ? "Libre"
    : isEmom(e) ? `EMOM ${e.sets} min · ${e.reps.replace(/\bemom\b/i, "").trim() || "1"} par minute`
    : perSet(e.reps, e.sets) ? `${e.reps} reps` : `${e.sets} × ${e.reps || "—"}`;
  return [what, e.load].filter(Boolean).join(" · ");
}
