import { addRecord, deleteRecord } from "@/app/athlete-actions";
import { formatDate } from "@/lib/dates";
import { type Goal, LIFTS, LIFT_KEYS, type LiftRecord, type Maxes, maxes, num, total } from "@/lib/lifts";
import type { Badge } from "@/lib/stats";
import { badgeProgress } from "@/lib/stats";
import { ActionForm, Field } from "./form";
import { LEVELS, level, trackValue } from "@/lib/levels";
import { levelStyle } from "./levels";
import { Disc, Tilt } from "./relief";
import { LineChart } from "./line-chart";

/** Carte d'athlète : nom, surnom, catégorie, quatre maxes et total. */
export function AthleteCard({ name, nickname, weightClass, best }: { name: string; nickname?: string; weightClass?: string; best: Maxes }) {
  const rank = level("total", trackValue("total", best), weightClass).index;
  return (
    <Tilt><section className="athlete" aria-label="Carte d'athlète" data-level={rank < 0 ? undefined : rank} style={rank < 0 ? undefined : levelStyle(rank)}>
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="text-2xl font-extrabold leading-tight break-words">{name}</p>{nickname && <p className="mt-0.5 font-medium text-accent-ink break-words">« {nickname} »</p>}{rank >= 0 && <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-field px-3 py-1 text-sm font-bold">{LEVELS[rank].mark} {LEVELS[rank].name}</p>}</div>
        <span className="flex shrink-0 flex-col items-center gap-2"><Disc size={92} />{weightClass && <span className="text-sm font-semibold">{weightClass}</span>}</span>
      </div>
      <dl className="relative mt-6 grid grid-cols-4 gap-2">
        {LIFT_KEYS.map((l) => <div key={l} className="min-w-0"><dd className="text-xl font-bold tabular-nums">{best[l] === undefined ? "—" : num(best[l])}</dd><dt className="truncate text-xs text-mute">{LIFTS[l]}</dt></div>)}
      </dl>
      <div className="relative mt-5 flex items-end justify-between border-t border-line pt-4"><span className="text-sm text-mute">Total street lifting</span>
        <span className="text-4xl font-extrabold tabular-nums text-accent-ink">{total(best) ? num(total(best)) : "—"}<span className="ml-1 text-base font-semibold text-ink">kg</span></span></div>
    </section></Tilt>
  );
}

/** Records par mouvement, avec objectif et progression. */
export function LiftBoard({ student, records, goals }: { student: string; records: LiftRecord[]; goals: Goal[] }) {
  const best = maxes(records);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        {LIFT_KEYS.map((l) => {
          const mine = records.filter((r) => r.lift === l), goal = goals.find((g) => g.lift === l), max = best[l];
          const gain = mine.length > 1 ? max! - Math.min(...mine.map((r) => Number(r.kg))) : 0;
          const pct = goal && max !== undefined ? Math.min(100, Math.round((max / (Number(goal.kg) || 1)) * 100)) : null;
          return (
            <div key={l} className="card p-4">
              <p className="text-sm text-mute">{LIFTS[l]}</p>
              <p className="mt-1 text-3xl font-extrabold tabular-nums">{max === undefined ? "—" : num(max)}{max !== undefined && <span className="ml-1 text-sm font-medium text-mute">kg</span>}</p>
              {gain > 0 && <p className="text-sm text-good">+{num(gain)} kg depuis le début</p>}
              {goal && <div className="mt-3"><div role="progressbar" aria-label={`Objectif ${LIFTS[l]}`} aria-valuenow={pct ?? 0} aria-valuemin={0} aria-valuemax={100} className="tube h-2.5 overflow-hidden rounded-full bg-field"><div className="h-full rounded-full bg-accent" style={{ width: `${pct ?? 0}%` }} /></div>
                <p className="mt-1.5 text-xs text-mute">{pct === 100 ? "✓ Objectif atteint : " : "Objectif "}{num(Number(goal.kg))} kg</p></div>}
            </div>
          );
        })}
      </div>
      {LIFT_KEYS.map((l) => {
        // Un seul point par jour, le meilleur.
        const days = new Map<string, number>();
        for (const r of records) if (r.lift === l && r.achieved_on) days.set(r.achieved_on, Math.max(days.get(r.achieved_on) ?? 0, Number(r.kg)));
        return days.size > 1 && <LineChart key={l} title={`Records ${LIFTS[l].toLowerCase()}`} unit="kg" points={[...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, value }))} />;
      })}
      <details className="card"><summary className="font-semibold">Ajouter un record</summary>
        <div className="mt-4"><ActionForm action={addRecord.bind(null, student)} submit="Ajouter ce record" reset>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="label">Mouvement</span><select name="lift" className="field">{LIFT_KEYS.map((l) => <option key={l} value={l}>{LIFTS[l]}</option>)}</select></label>
            <Field label="Charge pour 1 rep (kg)" name="kg" inputMode="decimal" required placeholder="65" />
          </div>
          <Field label="Date (facultatif)" name="date" type="date" />
          <Field label="Note (facultatif)" name="note" maxLength={200} placeholder="En compétition, à la salle…" />
          <p className="text-sm text-mute">Muscle-up, traction et dips : note la charge ajoutée, sans ton poids. Poids du corps = 0.</p>
        </ActionForm></div></details>
      {records.length > 0 && <details><summary className="py-1 text-sm text-mute">Tous les records ({records.length})</summary>
        <ul className="list mt-2">{records.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-2">
            <span className="min-w-0"><span className="block"><strong>{num(Number(r.kg))} kg</strong> · {LIFTS[r.lift]}</span><span className="block text-sm text-mute">{[r.achieved_on ? formatDate(r.achieved_on) : "Date inconnue", r.note].filter(Boolean).join(" · ")}</span></span>
            <ActionForm action={deleteRecord.bind(null, r.id)} submit="Supprimer" danger className="shrink-0" confirm={`Supprimer ce record de ${num(Number(r.kg))} kg ?`} />
          </li>))}</ul></details>}
    </div>
  );
}

const DISCS = ["#d3222a", "#1f57c3", "#f0b400", "#1f9d55"];
/** Trophées en forme de disques calibrés. */
export function Trophies({ list }: { list: Badge[] }) {
  const won = list.filter((b) => b.value >= b.goal).length;
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between"><h2>Trophées</h2><span className="text-sm text-mute">{won} / {list.length}</span></div>
      <ul className="card grid grid-cols-3 gap-x-2 gap-y-5 sm:grid-cols-5">
        {list.map((b) => {
          const ok = b.value >= b.goal, kind = { s: 0, w: 1, t: 2, k: 3 }[b.id[0]]!;
          return (
            <li key={b.id} className="flex flex-col items-center text-center">
              <span aria-hidden className={`trophy ${ok ? "" : "trophy-off"}`} style={{ "--disc": DISCS[kind] } as React.CSSProperties}><span>{b.mark}</span></span>
              <span className={`mt-2 text-xs font-medium ${ok ? "" : "text-mute"}`}>{b.label}</span>
              <span className="text-xs text-mute">{ok ? "✓ Gagné" : badgeProgress(b)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Tiles({ items }: { items: [string, string][] }) {
  return <dl className="grid gap-3" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>{items.map(([value, label]) => (
    <div key={label} className="card flex flex-col p-4"><dd className="text-2xl font-extrabold tabular-nums">{value}</dd><dt className="text-xs text-mute">{label}</dt></div>))}</dl>;
}
