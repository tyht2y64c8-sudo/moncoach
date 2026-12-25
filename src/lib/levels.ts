import { LIFTS, LIFT_KEYS, type Lift, type Maxes, total } from "./lifts";
import { PALIERS } from "./paliers";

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

/** Part des compétiteurs dépassée à chaque niveau, en %. À garder identique à TOP dans scripts/paliers.py. */
export const AHEAD = [0, 5, 20, 35, 50, 70, 85, 93, 97.5, 99.5];
export type Track = Lift | "total";
export const TRACKS: Track[] = ["total", ...LIFT_KEYS];
export const trackName = (t: Track) => (t === "total" ? "Total" : LIFTS[t]);
export const trackValue = (t: Track, m: Maxes) => (t === "total" ? (LIFT_KEYS.some((l) => m[l] !== undefined) ? total(m) : undefined) : m[t]);

/** Paliers d'un mouvement ou du total, d'après les vrais résultats de compétition. Sans catégorie : -80 kg. */
export const steps = (track: Track, weightClass = ""): number[] => (PALIERS[weightClass] ?? PALIERS["-80 kg"])[track];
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
