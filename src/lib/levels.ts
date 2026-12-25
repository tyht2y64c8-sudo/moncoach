import { LIFTS, LIFT_KEYS, type Lift, type Maxes, round25, total } from "./lifts";

/** Les 10 niveaux, du premier record au sommet. Couleurs : du clair au foncé du disque. */
export const LEVELS = [
  { name: "Débutant", mark: "🌱", from: "#8fd694", to: "#2f7d46", say: "L'aventure commence !" },
  { name: "Intermédiaire", mark: "💪", from: "#7cc4ff", to: "#1f63b5", say: "Les bases sont solides." },
  { name: "Confirmé", mark: "🔩", from: "#c9ccd6", to: "#5d6373", say: "Tu n'es plus là par hasard." },
  { name: "Guerrier", mark: "⚔️", from: "#ffb27a", to: "#b5451b", say: "Chaque kilo se mérite." },
  { name: "Machine", mark: "⚙️", from: "#ff8f8f", to: "#a11d2b", say: "Rien ne t'arrête." },
  { name: "Champion", mark: "🏆", from: "#ffe08a", to: "#b67a00", say: "Le podium t'attend." },
  { name: "Monstre", mark: "👹", from: "#d79bff", to: "#6a1fb0", say: "Les barres ont peur de toi." },
  { name: "Légende", mark: "👑", from: "#8ff5ea", to: "#0d7f8c", say: "On racontera ta séance." },
  { name: "GOAT", mark: "🐐", from: "#ffffff", to: "#8a8f9f", say: "Le meilleur de tous les temps." },
  { name: "Saiyan", mark: "⚡", from: "#fff3a0", to: "#ff8a00", say: "Ta puissance dépasse les 9000 !" },
] as const;

/** Charge à atteindre pour chaque niveau, pour un homme en -80 kg. À ajuster ici. */
const STEPS: Record<Lift, number[]> = {
  muscle_up: [0, 5, 10, 15, 20, 27.5, 35, 42.5, 50, 60],
  traction: [0, 20, 32.5, 45, 55, 65, 75, 87.5, 100, 115],
  dips: [0, 30, 45, 60, 72.5, 85, 100, 115, 130, 150],
  squat: [0, 80, 100, 120, 140, 157.5, 175, 200, 230, 260],
};
/** Adaptation des paliers à la catégorie de poids. */
const FACTORS: Record<string, number> = {
  "-66 kg": 0.88, "-73 kg": 0.94, "-80 kg": 1, "-87 kg": 1.05, "-94 kg": 1.1, "-101 kg": 1.14, "+101 kg": 1.18,
  "-52 kg": 0.5, "-57 kg": 0.54, "-63 kg": 0.58, "-70 kg": 0.62, "F +70 kg": 0.66,
};
export type Track = Lift | "total";
export const TRACKS: Track[] = ["total", ...LIFT_KEYS];
export const trackName = (t: Track) => (t === "total" ? "Total" : LIFTS[t]);
export const trackValue = (t: Track, m: Maxes) => (t === "total" ? (LIFT_KEYS.some((l) => m[l] !== undefined) ? total(m) : undefined) : m[t]);

/** Paliers d'un mouvement ; ceux du total sont la somme des quatre. */
export function steps(track: Track, weightClass = ""): number[] {
  if (track === "total") return LEVELS.map((_, i) => LIFT_KEYS.reduce((s, l) => s + steps(l, weightClass)[i], 0));
  return STEPS[track].map((kg) => round25(kg * (FACTORS[weightClass] ?? 1)));
}
/** Niveau atteint (-1 : aucun record), palier suivant, kilos restants et avancée vers lui. */
export function level(track: Track, kg: number | undefined, weightClass = "") {
  const list = steps(track, weightClass);
  const index = kg === undefined ? -1 : list.findLastIndex((s) => kg >= s);
  const next = index < 0 ? undefined : list[index + 1];
  return { index, next, left: next === undefined ? 0 : next - kg!, pct: next === undefined ? (index < 0 ? 0 : 100) : Math.floor(((kg! - list[index]) / (next - list[index])) * 100) };
}
export type Gain = { track: Track; kg: number; gain: number; from: number; to: number };
/** Ce qui a progressé entre deux séries de maxes : montées de niveau d'abord, les plus hautes en tête. */
export function gains(before: Maxes, after: Maxes, weightClass = ""): Gain[] {
  return TRACKS.flatMap((track) => {
    const a = trackValue(track, before), b = trackValue(track, after);
    if (b === undefined || (a !== undefined && b <= a)) return [];
    return [{ track, kg: b, gain: b - (a ?? 0), from: level(track, a, weightClass).index, to: level(track, b, weightClass).index }];
  }).filter((g) => g.to > g.from || g.track !== "total").sort((x, y) => Number(y.to > y.from) - Number(x.to > x.from) || y.to - x.to);
}
