"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { rest } from "@/components/ui";
import { FEELINGS } from "@/lib/dates";
import { isEmom, isFree, prescription, target } from "@/lib/sets";
import type { SetLog, Settings, Workout, WorkoutLog } from "@/lib/types";
import { saveLog } from "../../actions";
import { EmomTimer } from "./emom";

type Row = { we: string; n: number; reps: string; kg: string; done: boolean };
type Draft = { rows: Row[]; feeling: number | null; comment: string; finished: boolean };
const toNumber = (v: string) => { const n = parseFloat(v.replace(",", ".")); return Number.isFinite(n) ? n : null; };
const show = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));

function initial(workout: Workout, log: WorkoutLog | null, previous: Record<string, SetLog[]>): Draft {
  const rows = workout.workout_exercises.flatMap((e) => {
    // Exercice libre : on retrouve aussi les séries ajoutées par l'élève.
    const count = isFree(e) ? Math.max(e.sets, ...(log?.set_logs ?? []).filter((s) => s.workout_exercise_id === e.id).map((s) => s.set_number)) : e.sets;
    return Array.from({ length: count }, (_, i): Row => {
      const saved = log?.set_logs.find((s) => s.workout_exercise_id === e.id && s.set_number === i + 1);
      if (saved) return { we: e.id, n: i + 1, reps: show(saved.reps), kg: show(saved.load_kg), done: saved.done };
      const last = previous[e.exercise_id]?.find((s) => s.set_number === i + 1);
      const t = target(e, i + 1);
      return { we: e.id, n: i + 1, reps: t.reps, kg: t.kg ?? (t.bodyweight ? "" : show(last?.load_kg)), done: false };
    });
  });
  return { rows, feeling: log?.feeling ?? null, comment: log?.comment ?? "", finished: Boolean(log?.finished_at) };
}

export function Session({ userId, workout, log, previous, settings }: {
  userId: string; workout: Workout; log: WorkoutLog | null; previous: Record<string, SetLog[]>; settings: Settings;
}) {
  const key = `seance:${userId}:${workout.id}`;
  const [draft, setDraft] = useState(() => initial(workout, log, previous));
  const [sync, setSync] = useState<"ok" | "saving" | "error" | "idle">("idle");
  const [message, setMessage] = useState("");
  const [timer, setTimer] = useState<{ end: number; total: number } | null>(null);
  const [emom, setEmom] = useState<{ start: number; minutes: number; name: string; audio: AudioContext | null } | null>(null);
  const latest = useRef(draft);
  const version = useRef(0);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const debounce = useRef<ReturnType<typeof setTimeout>>(undefined);

  const push = useCallback(() => {
    clearTimeout(debounce.current);
    // Un envoi à la fois, pour qu'un ancien état n'écrase jamais un plus récent.
    const run = chain.current.then(async () => {
      const sent = version.current, d = latest.current;
      setSync("saving");
      try {
        const r = await saveLog({
          workout: workout.id, feeling: d.feeling, comment: d.comment, finished: d.finished,
          sets: d.rows.map((s) => ({ we: s.we, n: s.n, reps: toNumber(s.reps), kg: toNumber(s.kg), done: s.done })),
        });
        if (r.error) { setMessage(r.error); setSync("error"); return false; }
        if (sent === version.current) { localStorage.removeItem(key); setSync("ok"); }
        setMessage("");
        return true;
      } catch {
        setMessage("Pas de réseau : ta séance est gardée sur ce téléphone et sera envoyée au retour de la connexion.");
        setSync("error");
        return false;
      }
    });
    chain.current = run;
    return run;
  }, [key, workout.id]);

  const change = useCallback((next: Draft, now = false) => {
    latest.current = next; version.current++;
    setDraft(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* stockage indisponible */ }
    clearTimeout(debounce.current);
    if (now) return push();
    debounce.current = setTimeout(push, 1200);
  }, [key, push]);

  // Reprend une saisie qui n'avait pas pu être envoyée.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Draft | null;
      if (saved) {
        const base = latest.current;
        change({ ...saved, finished: saved.finished || base.finished, rows: [
          ...base.rows.map((r) => saved.rows.find((s) => s.we === r.we && s.n === r.n) ?? r),
          ...saved.rows.filter((s) => !base.rows.some((r) => r.we === s.we && r.n === s.n) && workout.workout_exercises.some((e) => e.id === s.we && isFree(e))),
        ] }, true);
      }
    } catch { localStorage.removeItem(key); }
    window.addEventListener("online", push);
    return () => window.removeEventListener("online", push);
  }, [key, change, push, workout.workout_exercises]);

  useEffect(() => {
    if (sync !== "error") return;
    const t = setTimeout(push, 15000);
    return () => clearTimeout(t);
  }, [sync, message, push]);

  const edit = (row: Row, patch: Partial<Row>) =>
    change({ ...latest.current, rows: latest.current.rows.map((r) => (r.we === row.we && r.n === row.n ? { ...r, ...patch } : r)) }, "done" in patch);

  const addSet = (we: string) => {
    const mine = latest.current.rows.filter((r) => r.we === we), last = mine[mine.length - 1];
    if (mine.length < 20) change({ ...latest.current, rows: [...latest.current.rows, { we, n: mine.length + 1, reps: last?.reps ?? "", kg: last?.kg ?? "", done: false }] });
  };
  const startEmom = (minutes: number, name: string) => {
    // Le son doit être créé pendant l'appui, sinon l'iPhone le bloque.
    let audio: AudioContext | null = null;
    try { audio = new AudioContext(); void audio.resume(); } catch { /* chrono sans son */ }
    setTimer(null); setEmom({ start: Date.now() + 5000, minutes, name, audio });
  };

  const exercises = [...workout.workout_exercises].sort((a, b) => a.position - b.position);
  const doneCount = draft.rows.filter((r) => r.done).length;
  return (
    <>
      <div>
        <Link href="/eleve" className="text-sm text-mute">← Retour</Link>
        <h1 className="mt-2">{workout.title}</h1>
        <div className="mt-1 flex justify-between gap-3 text-sm text-mute" aria-live="polite">
          <span>{doneCount} / {draft.rows.length} séries</span>
          <span>{{ ok: "✓ Enregistré", saving: "Enregistrement…", error: "Non envoyé", idle: "" }[sync]}</span>
        </div>
        {message && <p className="mt-2 text-sm text-bad">{message}</p>}
        {workout.notes && <p className="mt-3 whitespace-pre-line">{workout.notes}</p>}
      </div>

      {exercises.map((e) => {
        const last = previous[e.exercise_id];
        const details = [e.rest_seconds > 0 && `Repos ${rest(e.rest_seconds)}`, settings.show_rpe && e.rpe && `RPE ${e.rpe}`, settings.show_tempo && e.tempo && `Tempo ${e.tempo}`].filter(Boolean);
        return (
          <section key={e.id} className="card space-y-3">
            <div>
              <h2>{e.exercises.name}</h2>
              <p className="font-medium text-accent-ink">{prescription(e)}</p>
              {details.length > 0 && <p className="text-sm text-mute">{details.join(" · ")}</p>}
              {e.comment && <p className="mt-1 whitespace-pre-line text-sm">{e.comment}</p>}
              {last && <p className="mt-1 text-sm text-mute">Dernière fois : {last.sort((a, b) => a.set_number - b.set_number).map((x) => `${x.reps ?? "?"}${x.load_kg ? ` × ${show(x.load_kg)} kg` : " reps"}`).join(", ")}</p>}
            </div>
            {(e.exercises.instructions || e.exercises.video_url) && (
              <details className="text-sm"><summary className="py-1 text-mute">Consignes{e.exercises.video_url && " et vidéo"}</summary>
                <p className="mt-1 whitespace-pre-line">{e.exercises.instructions}</p>
                {e.exercises.video_url && <a className="link mt-2 inline-block" href={e.exercises.video_url} target="_blank" rel="noreferrer">Voir la vidéo</a>}
              </details>
            )}
            {isEmom(e) && <button type="button" className="btn-2 w-full" disabled={Boolean(emom)} onClick={() => startEmom(e.sets, e.exercises.name)}>Lancer le chrono EMOM ({e.sets} min)</button>}
            <div className="space-y-2">
              <div className="grid grid-cols-[2rem_1fr_1fr_3rem] gap-2 text-sm text-mute" aria-hidden><span>{isEmom(e) ? "Min" : "Série"}</span><span className="pl-3">Kg</span><span className="pl-3">Reps</span><span /></div>
              {draft.rows.filter((r) => r.we === e.id).map((r) => (
                <div key={r.n} className="grid grid-cols-[2rem_1fr_1fr_3rem] items-center gap-2">
                  <span className="text-center font-semibold tabular-nums">{r.n}</span>
                  <input className="field" inputMode="decimal" aria-label={`${e.exercises.name}, série ${r.n}, charge en kg`} value={r.kg} onChange={(ev) => edit(r, { kg: ev.target.value })} />
                  <input className="field" inputMode="numeric" aria-label={`${e.exercises.name}, série ${r.n}, répétitions`} value={r.reps} onChange={(ev) => edit(r, { reps: ev.target.value })} />
                  <button type="button" aria-pressed={r.done} aria-label={`${e.exercises.name}, série ${r.n} faite`}
                    className={`h-11 rounded-lg border text-lg font-bold ${r.done ? "border-accent bg-accent text-on-accent" : "border-line bg-field text-mute"}`}
                    onClick={() => { edit(r, { done: !r.done }); if (!r.done && e.rest_seconds && !isEmom(e) && !emom) setTimer({ end: Date.now() + e.rest_seconds * 1000, total: e.rest_seconds }); }}>✓</button>
                </div>
              ))}
              {isFree(e) && <button type="button" className="btn-2 w-full" onClick={() => addSet(e.id)}>+ Ajouter une série</button>}
            </div>
          </section>
        );
      })}

      <section className="card space-y-4">
        <h2>Fin de séance</h2>
        <fieldset>
          <legend className="label">Ton ressenti</legend>
          <div className="grid grid-cols-5 gap-1.5">
            {FEELINGS.map((f, i) => (
              <button key={f} type="button" aria-pressed={draft.feeling === i + 1} onClick={() => change({ ...latest.current, feeling: i + 1 })}
                className={`min-h-12 rounded-lg border px-0.5 text-xs font-medium ${draft.feeling === i + 1 ? "border-accent bg-accent text-on-accent" : "border-line bg-field"}`}>{f}</button>
            ))}
          </div>
        </fieldset>
        <label className="block"><span className="label">Commentaire pour ton coach</span>
          <textarea className="field" rows={3} maxLength={4000} value={draft.comment} onChange={(e) => change({ ...latest.current, comment: e.target.value })} />
        </label>
        {draft.finished
          ? <p className="font-semibold text-good">✓ {settings.finish_message}</p>
          : <button type="button" className="btn w-full" onClick={() => {
              const left = draft.rows.length - doneCount;
              if (left && !window.confirm(`${left} série${left > 1 ? "s ne sont pas cochées" : " n'est pas cochée"}. Terminer quand même ?`)) return;
              setTimer(null); setEmom(null); change({ ...latest.current, finished: true }, true);
            }}>Terminer la séance</button>}
      </section>
      {emom && <EmomTimer key={emom.start} {...emom} onClose={() => setEmom(null)} />}
      {timer && <RestTimer key={timer.end} timer={timer} onClose={() => setTimer(null)} onAdd={() => setTimer({ end: Math.max(timer.end, Date.now()) + 15000, total: timer.total + 15 })} />}
    </>
  );
}

function RestTimer({ timer, onClose, onAdd }: { timer: { end: number; total: number }; onClose: () => void; onAdd: () => void }) {
  const [left, setLeft] = useState(() => Math.ceil((timer.end - Date.now()) / 1000));
  useEffect(() => {
    const id = setInterval(() => {
      const n = Math.max(0, Math.ceil((timer.end - Date.now()) / 1000));
      setLeft(n);
      if (n === 0) { clearInterval(id); navigator.vibrate?.([200, 100, 200]); }
    }, 250);
    return () => clearInterval(id);
  }, [timer.end]);
  return (
    <div role="timer" aria-label="Temps de repos" className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 mx-auto max-w-2xl px-3 md:bottom-4">
      <div className="overflow-hidden rounded-xl border border-line bg-field shadow-lg">
        <div className="h-1 bg-accent" style={{ width: `${Math.min(100, (left / timer.total) * 100)}%` }} />
        <div className="flex items-center gap-2 p-2 pl-4">
          <span className="mr-auto text-xl font-bold tabular-nums">{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "C'est reparti !"}</span>
          <button className="btn-2" onClick={onAdd}>+15 s</button><button className="btn-2" onClick={onClose}>{left ? "Passer" : "Fermer"}</button>
        </div>
      </div>
    </div>
  );
}
