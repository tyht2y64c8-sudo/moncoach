"use client";
import { useEffect, useRef, useState } from "react";
import { DAYS, addDays, formatDate, isDate, mondayOf } from "@/lib/dates";
import { type Maxes, LIFTS } from "@/lib/lifts";
import { bump, isPercent, percentToKg } from "@/lib/sets";
import type { Exercise, Program, Settings } from "@/lib/types";
import { saveExercise, saveProgram } from "../../actions";

type Item = { id: string; exercise_id: string; sets: number; reps: string; load: string; rpe: string; rest_seconds: number; tempo: string; comment: string };
type Day = { id: string; title: string; day: number; notes: string; done: boolean; exercises: Item[] };
type Week = { id: string; note: string; workouts: Day[] };
type Tree = { id: string; title: string; description: string; start_date: string | null; weeks: Week[] };

const uid = () => crypto.randomUUID();
const by = (a: { position: number }, b: { position: number }) => a.position - b.position;
const toTree = (p: Program): Tree => ({
  id: p.id, title: p.title, description: p.description, start_date: p.start_date,
  weeks: [...p.program_weeks].sort(by).map((w) => ({
    id: w.id, note: w.note, workouts: [...w.workouts].sort((a, b) => a.day - b.day || by(a, b)).map((s) => ({
      id: s.id, title: s.title, day: s.day, notes: s.notes, done: s.workout_logs.length > 0,
      exercises: [...s.workout_exercises].sort(by).map(({ id, exercise_id, sets, reps, load, rpe, rest_seconds, tempo, comment }) => ({ id, exercise_id, sets, reps, load, rpe, rest_seconds, tempo, comment })),
    })),
  })),
});
const copyDay = (d: Day): Day => ({ ...d, id: uid(), done: false, exercises: d.exercises.map((e) => ({ ...e, id: uid() })) });
const copyWeek = (w: Week): Week => ({ ...w, id: uid(), workouts: w.workouts.map(copyDay) });
const swap = <T,>(list: T[], i: number, j: number) => { const n = [...list]; [n[i], n[j]] = [n[j], n[i]]; return n; };

export function Editor({ program, library, settings, best }: { program: Program; library: Exercise[]; settings: Settings; best: Maxes }) {
  const [tree, setTree] = useState(() => toTree(program));
  const [current, setCurrent] = useState(0);
  const [extra, setExtra] = useState<Exercise[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok?: string; error?: string }>({});
  const version = useRef(0);
  const exercises = [...library, ...extra.filter((e) => !library.some((l) => l.id === e.id))];
  const groups = [...new Set(exercises.map((e) => e.muscle))].sort();
  const week = tree.weeks[Math.min(current, tree.weeks.length - 1)];

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    // Couvre aussi les liens internes, qui ne rechargent pas la page.
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a[href]");
      if (a && !a.getAttribute("target") && !window.confirm("Tes modifications ne sont pas enregistrées. Quitter quand même ?")) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", click, true);
    return () => { window.removeEventListener("beforeunload", warn); document.removeEventListener("click", click, true); };
  }, [dirty]);

  const update = (next: Tree) => { version.current++; setTree(next); setDirty(true); setMessage({}); };
  const setWeek = (patch: Partial<Week>) => update({ ...tree, weeks: tree.weeks.map((w) => (w.id === week.id ? { ...w, ...patch } : w)) });
  const setDay = (id: string, patch: Partial<Day>) => setWeek({ workouts: week.workouts.map((d) => (d.id === id ? { ...d, ...patch } : d)) });
  const setItem = (day: Day, id: string, patch: Partial<Item>) => setDay(day.id, { exercises: day.exercises.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  const addItem = (day: Day, exercise_id: string) => {
    if (exercise_id) setDay(day.id, { exercises: [...day.exercises, { id: uid(), exercise_id, sets: 3, reps: "10", load: "", rpe: "", rest_seconds: 90, tempo: "", comment: "" }] });
  };
  const createExercise = async (day: Day) => {
    const name = window.prompt("Nom du nouvel exercice")?.trim();
    if (!name) return;
    const data = new FormData(); data.set("name", name); data.set("muscle", window.prompt("Muscle travaillé (facultatif)") ?? "");
    const r = await saveExercise(null, {}, data).catch(() => ({ error: "Connexion impossible." }) as Awaited<ReturnType<typeof saveExercise>>);
    if (!r.exercise) return setMessage({ error: r.error });
    setExtra((x) => [...x, r.exercise!]);
    addItem(day, r.exercise.id);
  };
  const save = async () => {
    setSaving(true);
    const sent = version.current;
    const r = await saveProgram(tree).catch(() => ({ error: "Connexion impossible. Tes modifications sont toujours à l'écran." }) as { ok?: string; error?: string });
    setSaving(false); setMessage(r);
    if (r.ok && sent === version.current) setDirty(false);
  };
  /** Monte ou baisse les charges chiffrées de la semaine. +kg s'applique aux mouvements choisis. */
  const adjust = (kg: number, only: "lift" | "other" | "all") => setWeek({ workouts: week.workouts.map((d) => (d.done ? d : { ...d, exercises: d.exercises.map((e) => {
    const lift = exercises.find((x) => x.id === e.exercise_id)?.lift;
    return only === "all" || (only === "lift") === Boolean(lift) ? { ...e, load: bump(e.load, kg) } : e;
  }) })) });
  const removeDay = (d: Day) => {
    if (d.done && !window.confirm("L'élève a déjà commencé cette séance. La retirer du programme ? Son historique est conservé.")) return;
    setWeek({ workouts: week.workouts.filter((x) => x.id !== d.id) });
  };
  const removeWeek = () => {
    if (!window.confirm("Retirer cette semaine et ses séances ?")) return;
    update({ ...tree, weeks: tree.weeks.filter((w) => w.id !== week.id) }); setCurrent(Math.max(0, current - 1));
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
        <label className="block"><span className="label">Titre</span><input className="field text-lg font-semibold" value={tree.title} maxLength={160} onChange={(e) => update({ ...tree, title: e.target.value })} /></label>
        {program.student_id && <label className="block"><span className="label">Semaine de départ (lundi)</span><input className="field" type="date" value={tree.start_date ?? ""} onChange={(e) => isDate(e.target.value) && update({ ...tree, start_date: mondayOf(e.target.value) })} /></label>}
      </div>
      <label className="block"><span className="label">Description pour l'élève</span><textarea className="field" rows={2} value={tree.description} onChange={(e) => update({ ...tree, description: e.target.value })} /></label>

      <details className="text-sm"><summary className="py-1 text-mute">Écrire un EMOM, une vague ou un exercice libre</summary>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li><b>EMOM</b> : nombre de minutes dans Séries, puis « 1 EMOM » dans Reps. L&apos;élève a un chrono qui sonne à chaque minute.</li>
          <li><b>Vague ou montée</b> : 3 séries, « 5 / 3 / 1 » dans Reps et « 100 / 107,5 / 115 kg » dans Charge. Chaque série a ses propres valeurs.</li>
          <li><b>Exercice libre</b> : 1 série et « Libre » dans Reps. L&apos;élève ajoute ses séries.</li>
          <li><b>Poids du corps</b> : « PDC » dans Charge. <b>Lesté</b> : « +10 kg ».</li>
          <li><b>Pourcentage</b> : « 80 % » ou « 70 / 80 / 90 % » dans Charge, sur un exercice relié à un mouvement de compétition. Chaque élève voit ses kilos, calculés sur son record.</li>
        </ul></details>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Semaines">
        {tree.weeks.map((w, i) => <button key={w.id} type="button" aria-pressed={w.id === week.id} onClick={() => setCurrent(i)} className={`min-h-11 shrink-0 rounded-lg px-4 font-medium ${w.id === week.id ? "bg-accent text-on-accent" : "bg-solid"}`}>S{i + 1}</button>)}
        <button type="button" className="btn-2 shrink-0" onClick={() => { update({ ...tree, weeks: [...tree.weeks, { id: uid(), note: "", workouts: [] }] }); setCurrent(tree.weeks.length); }}>+ Semaine</button>
      </div>

      <section className="space-y-4" aria-label={`Semaine ${current + 1}`}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto">Semaine {current + 1}{tree.start_date && <span className="text-sm font-normal text-mute"> · du {formatDate(addDays(tree.start_date, current * 7))}</span>}</h2>
          <button type="button" className="btn-2" onClick={() => { update({ ...tree, weeks: [...tree.weeks.slice(0, current + 1), copyWeek(week), ...tree.weeks.slice(current + 1)] }); setCurrent(current + 1); }}>Dupliquer la semaine</button>
          {tree.weeks.length > 1 && <button type="button" className="btn-2 text-bad" onClick={removeWeek}>Retirer</button>}
        </div>
        <Adjust onApply={adjust} />
        <input className="field" placeholder="Consigne de la semaine (facultatif)" aria-label="Consigne de la semaine" value={week.note} onChange={(e) => setWeek({ note: e.target.value })} />

        {week.workouts.map((d) => (
          <div key={d.id} className="card space-y-4">
            <div className="grid grid-cols-[1fr_8rem] gap-3">
              <label><span className="label">Séance</span><input className="field font-semibold" value={d.title} onChange={(e) => setDay(d.id, { title: e.target.value })} /></label>
              <label><span className="label">Jour</span><select className="field" value={d.day} onChange={(e) => setDay(d.id, { day: Number(e.target.value) })}>{DAYS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></label>
            </div>
            <input className="field" placeholder="Consigne de la séance (facultatif)" aria-label="Consigne de la séance" value={d.notes} onChange={(e) => setDay(d.id, { notes: e.target.value })} />
            {d.exercises.map((e, i) => {
              const cell = (label: string, key: "reps" | "load" | "rpe" | "tempo", placeholder: string) => (
                <label key={key}><span className="label">{label}</span><input className="field" value={e[key]} placeholder={placeholder} maxLength={40} onChange={(ev) => setItem(d, e.id, { [key]: ev.target.value })} /></label>
              );
              return (
                <div key={e.id} className="space-y-3 border-t border-line pt-4">
                  <div className="flex gap-2">
                    <select className="field font-medium" aria-label="Exercice" value={e.exercise_id} onChange={(ev) => setItem(d, e.id, { exercise_id: ev.target.value })}><Options groups={groups} exercises={exercises} /></select>
                    <button type="button" className="btn-2 px-3" aria-label="Monter" disabled={i === 0} onClick={() => setDay(d.id, { exercises: swap(d.exercises, i, i - 1) })}>↑</button>
                    <button type="button" className="btn-2 px-3" aria-label="Descendre" disabled={i === d.exercises.length - 1} onClick={() => setDay(d.id, { exercises: swap(d.exercises, i, i + 1) })}>↓</button>
                    <button type="button" className="btn-2 px-3 text-bad" aria-label="Retirer l'exercice" onClick={() => setDay(d.id, { exercises: d.exercises.filter((x) => x.id !== e.id) })}>✕</button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
                    <NumberCell label="Séries" value={e.sets} min={1} max={20} onChange={(sets) => setItem(d, e.id, { sets })} />
                    {cell("Reps", "reps", "8-10")}{cell("Charge", "load", "60 kg")}
                    <NumberCell label="Repos (s)" value={e.rest_seconds} min={0} max={1800} onChange={(rest_seconds) => setItem(d, e.id, { rest_seconds })} />
                    {settings.show_rpe && cell("RPE", "rpe", "8")}{settings.show_tempo && cell("Tempo", "tempo", "3-1-1")}
                  </div>
                  {isPercent(e.load) && (() => {
                    const lift = exercises.find((x) => x.id === e.exercise_id)?.lift, kg = lift && percentToKg(e.load, best[lift]);
                    return <p className="text-sm text-mute">{!lift ? "Relie cet exercice à un mouvement de compétition dans Exercices pour convertir les %." : kg ? `= ${kg} (max ${LIFTS[lift].toLowerCase()} ${best[lift]?.toLocaleString("fr-FR")} kg)` : program.student_id ? `Ajoute son record de ${LIFTS[lift].toLowerCase()} pour voir les kilos.` : "Converti en kilos pour chaque élève."}</p>;
                  })()}
                  <input className="field" placeholder="Commentaire (facultatif)" aria-label="Commentaire" value={e.comment} onChange={(ev) => setItem(d, e.id, { comment: ev.target.value })} />
                </div>
              );
            })}
            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              <select className="field sm:w-64" aria-label="Ajouter un exercice" value="" onChange={(e) => addItem(d, e.target.value)}><option value="">+ Ajouter un exercice</option><Options groups={groups} exercises={exercises} /></select>
              <button type="button" className="btn-2" onClick={() => createExercise(d)}>Nouvel exercice</button>
              <button type="button" className="btn-2" onClick={() => setWeek({ workouts: [...week.workouts, { ...copyDay(d), day: Math.min(7, d.day + 1) }] })}>Dupliquer</button>
              <button type="button" className="btn-2 text-bad" onClick={() => removeDay(d)}>Retirer la séance</button>
            </div>
          </div>
        ))}
        <button type="button" className="btn-2 w-full" onClick={() => {
          const free = [1, 3, 5, 2, 4, 6, 7].find((n) => !week.workouts.some((d) => d.day === n)) ?? 1;
          setWeek({ workouts: [...week.workouts, { id: uid(), title: `Séance ${week.workouts.length + 1}`, day: free, notes: "", done: false, exercises: [] }] });
        }}>+ Ajouter une séance</button>
      </section>

      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 flex items-center gap-3 rounded-2xl bg-solid p-3 shadow-xl shadow-black/40 md:bottom-4">
        <p className="mr-auto text-sm" aria-live="polite">{message.error ? <span className="text-bad">{message.error}</span> : dirty ? "Modifications non enregistrées" : <span className="text-mute">{message.ok ?? "Tout est enregistré"}</span>}</p>
        <button type="button" className="btn shrink-0" disabled={!dirty || saving} onClick={save}>{saving ? "Un instant…" : "Enregistrer le programme"}</button>
      </div>
    </div>
  );
}

function Options({ groups, exercises }: { groups: string[]; exercises: Exercise[] }) {
  return groups.map((g) => <optgroup key={g} label={g || "Autres"}>{exercises.filter((e) => e.muscle === g).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup>);
}

function Adjust({ onApply }: { onApply: (kg: number, only: "lift" | "other" | "all") => void }) {
  const [kg, setKg] = useState("2,5"), [only, setOnly] = useState<"lift" | "other" | "all">("lift");
  const n = parseFloat(kg.replace(",", ".")), ok = n > 0 && n <= 100;
  return (
    <details className="card"><summary className="font-medium">Ajuster les charges de la semaine</summary>
      <div className="mt-4 space-y-3">
        <div className="grid grid-cols-[6rem_1fr] gap-3"><label><span className="label">Kilos</span><input className="field" inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} /></label>
          <label><span className="label">Sur</span><select className="field" value={only} onChange={(e) => setOnly(e.target.value as typeof only)}><option value="lift">Mouvements de compétition</option><option value="other">Renfo</option><option value="all">Tout</option></select></label></div>
        <div className="grid grid-cols-2 gap-2"><button type="button" className="btn-2" disabled={!ok} onClick={() => onApply(-n, only)}>− {kg} kg</button><button type="button" className="btn-2" disabled={!ok} onClick={() => onApply(n, only)}>+ {kg} kg</button></div>
        <p className="text-sm text-mute">Astuce : duplique la semaine, puis ajoute 2,5 kg. PDC, % et « Libre » ne changent pas, les séances déjà commencées non plus.</p>
      </div></details>
  );
}

/** Laisse vider le champ pendant la frappe, puis borne la valeur. */
function NumberCell({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const [raw, setRaw] = useState<string | null>(null);
  return (
    <label><span className="label">{label}</span>
      <input className="field" inputMode="numeric" value={raw ?? String(value)} onBlur={() => setRaw(null)} onChange={(e) => {
        const v = e.target.value.replace(/\D/g, ""); setRaw(v);
        if (v) onChange(Math.min(max, Math.max(min, Number(v))));
      }} /></label>
  );
}
