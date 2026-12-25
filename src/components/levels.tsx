import { type Maxes, WEIGHT_CLASSES, num } from "@/lib/lifts";
import { COMPETITIONS } from "@/lib/paliers";
import { AHEAD, LEVELS, TRACKS, level, steps, trackName, trackValue } from "@/lib/levels";

export const levelStyle = (i: number) => ({ "--from": LEVELS[i].from, "--to": LEVELS[i].to }) as React.CSSProperties;

/** Médaille d'un niveau. Les trois derniers ont une aura. */
export function Medal({ index, size = 56 }: { index: number; size?: number }) {
  return index < 0 ? <span aria-hidden className="medal medal-off" style={{ "--d": `${size}px` } as React.CSSProperties}>?</span>
    : <span aria-hidden className={`medal ${index > 6 ? "medal-aura" : ""}`} style={{ ...levelStyle(index), "--d": `${size}px` } as React.CSSProperties}><span>{LEVELS[index].mark}</span></span>;
}

/** Niveaux d'un athlète : général (total) puis par mouvement, avec ce qu'il reste à prendre. */
export function Levels({ best, weightClass = "", coach }: { best: Maxes; weightClass?: string; coach?: boolean }) {
  const known = WEIGHT_CLASSES.includes(weightClass);
  return (
    <section className="space-y-3" aria-label="Niveaux">
      <h2>{coach ? "Ses niveaux" : "Mes niveaux"}</h2>
      <ul className="list">
        {TRACKS.map((t) => {
          const kg = trackValue(t, best), x = level(t, kg, weightClass), general = t === "total";
          return (
            <li key={t} className={`flex items-center gap-4 ${general ? "p-5" : "px-5 py-4"}`}>
              <Medal index={x.index} size={general ? 84 : 52} />
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-2 text-sm text-mute"><span>{general ? "Niveau général · total" : trackName(t)}</span><span className="shrink-0 font-semibold tabular-nums text-ink">{kg === undefined ? "—" : `${num(kg)} kg`}</span></p>
                <p className={general ? "text-2xl font-extrabold" : "font-bold"}>{x.index < 0 ? "À débloquer" : LEVELS[x.index].name}</p>
                <div role="progressbar" aria-label={`${trackName(t)}, vers le niveau suivant`} aria-valuenow={x.pct} aria-valuemin={0} aria-valuemax={100} className="tube mt-2 h-2.5 overflow-hidden rounded-full bg-field"><div className="level-bar h-full rounded-full" style={{ ...levelStyle(Math.max(0, Math.min(LEVELS.length - 1, x.index + 1))), width: `${x.pct}%` }} /></div>
                <p className="mt-1.5 text-xs text-mute">{x.index < 0 ? (general ? "Ajoute un premier record." : "Ajoute ton premier record ici.") : x.next === undefined ? "Niveau maximum atteint 🔥" : `Plus que ${num(x.left)} kg avant ${LEVELS[x.index + 1].name}`}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <details className="card"><summary className="font-semibold">Voir tous les paliers</summary>
        <div className="-mx-5 mt-4 overflow-x-auto px-5"><table className="w-full text-[13px] tabular-nums">
          <thead><tr className="border-b border-line text-right text-mute"><th className="py-2 text-left font-medium">Niveau</th>{["Total", "MU", "Trac.", "Dips", "Squat"].map((h) => <th key={h} className="py-2 pl-1.5 font-medium">{h}</th>)}</tr></thead>
          <tbody>{LEVELS.map((l, i) => <tr key={l.name} className="border-b border-line text-right last:border-0"><th scope="row" className="whitespace-nowrap py-2 text-left font-medium">{l.mark} {l.name}{i > 0 && <span className="block text-xs font-normal text-mute">devant {num(AHEAD[i])} %</span>}</th>
            {TRACKS.map((t) => <td key={t} className={`py-2 pl-1.5 ${level(t, trackValue(t, best), weightClass).index >= i ? "font-bold text-good" : ""}`}>{i ? num(steps(t, weightClass)[i]) : "1er"}</td>)}</tr>)}</tbody>
        </table></div>
        <p className="mt-3 text-sm text-mute">{known ? `Paliers en kg pour la catégorie ${weightClass}.` : `Catégorie non renseignée : paliers en kg de la catégorie -80 kg. ${coach ? "Elle se remplira dès qu'il notera son poids, ou fixe-la dans Fiche et notes." : "Note ton poids plus bas : ta catégorie se remplit toute seule."}`} Muscle-up, traction et dips : charge ajoutée.</p>
        <p className="mt-2 text-sm text-mute">« Devant 50 % » : mieux qu'environ la moitié des compétiteurs de la catégorie. Calculé sur {COMPETITIONS} compétitions, données <a className="link" href="https://openstreetlifting.org/fr" target="_blank" rel="noreferrer">OpenStreetlifting</a>.</p>
      </details>
    </section>
  );
}
