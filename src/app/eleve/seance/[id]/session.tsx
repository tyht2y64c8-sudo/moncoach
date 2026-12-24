"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { addRecord } from "@/app/athlete-actions";
import { ActionForm } from "@/components/form";
import { Plates } from "@/components/plates";
import { rest } from "@/components/ui";
import { FEELINGS, today } from "@/lib/dates";
import { LIFTS, LIFT_KEYS, type Maxes, num } from "@/lib/lifts";
import { isEmom, isFree, prescription, target } from "@/lib/sets";
import type { SetLog, Settings, Workout, WorkoutLog } from "@/lib/types";
import { saveLog } from "../../actions";
import { EmomTimer } from "./emom";

type Row = { we: string; n: number; reps: string; kg: string; done: boolean };
type Draft = { rows: Row[]; feeling: number | null; comment: string; finished: boolean };
const toNumber = (v: string) => { const n = parseFloat(v.replace(",", ".")); return Number.isFinite(n) ? n : null; };
const show = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));

function initial(workout: Workout, log: WorkoutLog | null, previous: Record<string, SetLog[]>, best: Maxes): Draft {
  const rows = workout.workout_exercises.flatMap((e) => {
    // Exercice libre : on retrouve aussi les séries ajoutées par l'élève.
    const count = isFree(e) ? Math.max(e.sets, ...(log?.set_logs ?? []).filter((s) => s.workout_exercise_id === e.id).map((s) => s.set_number)) : e.sets;
    return Array.from({ length: count }, (_, i): Row => {
      const saved = log?.set_logs.find((s) => s.workout_exercise_id === e.id && s.set_number === i + 1);
      if (saved) return { we: e.id, n: i + 1, reps: show(saved.reps), kg: show(saved.load_kg), done: saved.done };
      const last = previous[e.exercise_id]?.find((s) => s.set_number === i + 1);
      const t = target(e, i + 1, best);
      return { we: e.id, n: i + 1, reps: t.reps, kg: t.kg ?? (t.blank ? "" : show(last?.load_kg)), done: false };
    });
  });
  return { rows, feeling: log?.feeling ?? null, comment: log?.comment ?? "", finished: Boolean(log?.finished_at) };
}

export function Session({ userId, workout, log, previous, settings, best, fatigue }: {
  userId: string; workout: Workout; log: WorkoutLog | null; previous: Record<string, SetLog[]>; settings: Settings; best: Maxes; fatigue: number | null;
}) {
  const key = `seance:${userId}:${workout.id}`;
  const [draft, setDraft] = useState(() => initial(workout, log, previous, best));
  const [sync, setSync] = useState<"ok" | "saving" | "error" | "idle">("idle");
  const [message, setMessage] = useState("");
  const [timer, setTimer] = useState<{ end: number; total: number } | null>(null);
  const [emom, setEmom] = useState<{ start: number; minutes: number; name: string; audio: AudioContext | null } | null>(null);
  const [adapted, setAdapted] = useState(false);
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

  useEffect(() => { try { setAdapted(localStorage.getItem(`${key}:forme`) === "1"); } catch { /* stockage indisponible */ } }, [key]);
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
  // Un seul exercice déplié : celui en cours. On passe au suivant quand toutes ses séries sont cochées.
  const pending = (skip?: string) => exercises.find((e) => e.id !== skip && latest.current.rows.some((r) => r.we === e.id && !r.done))?.id ?? null;
  const [choice, setChoice] = useState<string | null>(); // undefined : rien touché, on suit l'avancement
  const open = choice !== undefined ? choice : draft.finished ? null : exercises.find((e) => draft.rows.some((r) => r.we === e.id && !r.done))?.id ?? null;
  const [panel, setPanel] = useState<"aide" | "disques" | null>(null);
  const reveal = (id: string | null) => { setChoice(id); setPanel(null); };
  const advance = (e: (typeof exercises)[number]) => {
    if (isFree(e) || latest.current.rows.some((r) => r.we === e.id && !r.done)) return;
    const id = pending(e.id);
    reveal(id);
    requestAnimationFrame(() => document.getElementById(id ? `ex-${id}` : "fin")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  };
  const doneCount = draft.rows.filter((r) => r.done).length;
  // Forme du jour : ajuste seulement les exercices de renfo, jamais les mouvements de compétition.
  const percent = fatigue === 1 ? settings.fatigue_up : fatigue === 3 ? -settings.fatigue_down : 0;
  const light = (r: Row) => !r.done && Boolean(toNumber(r.kg)) && exercises.some((e) => e.id === r.we && !e.exercises.lift);
  const adapt = () => {
    change({ ...latest.current, rows: latest.current.rows.map((r) => (light(r) ? { ...r, kg: show(Math.round(toNumber(r.kg)! * (1 + percent / 100) * 2) / 2) } : r)) });
    setAdapted(true); try { localStorage.setItem(`${key}:forme`, "1"); } catch { /* stockage indisponible */ }
  };
  const lifted = draft.rows.reduce((s, r) => s + (r.done ? (toNumber(r.reps) ?? 0) * (toNumber(r.kg) ?? 0) : 0), 0);
  // Record battu : une rep validée plus lourde que le max connu.
  const beaten = LIFT_KEYS.flatMap((l) => {
    const top = Math.max(0, ...draft.rows.filter((r) => r.done && (toNumber(r.reps) ?? 0) >= 1 && exercises.some((e) => e.id === r.we && e.exercises.lift === l)).map((r) => toNumber(r.kg) ?? 0));
    return best[l] !== undefined && top > best[l] ? [{ lift: l, kg: top }] : [];
  });
  return (
    <>
      <div>
        <Link href="/eleve" className="text-sm text-mute">← Retour</Link>
        <h1 className="mt-2">{workout.title}</h1>
        <div className="mt-1 flex justify-between gap-3 text-sm text-mute" aria-live="polite">
          <span>{doneCount} / {draft.rows.length} séries</span>
          <span>{{ ok: "✓ Enregistré", saving: "Enregistrement…", error: "Non envoyé", idle: "" }[sync]}</span>
        </div>
        <div aria-hidden className="tube mt-2 h-2.5 overflow-hidden rounded-full bg-field"><div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${draft.rows.length ? (doneCount / draft.rows.length) * 100 : 0}%` }} /></div>
        {message && <p className="mt-2 text-sm text-bad">{message}</p>}
        {workout.notes && <p className="mt-3 whitespace-pre-line">{workout.notes}</p>}
      </div>

      {percent !== 0 && !draft.finished && (adapted ? <p className="text-sm text-mute">✓ Charges de renfo adaptées à ta forme ({percent > 0 && "+"}{percent} %).</p> : draft.rows.some(light) && (
        <section className="card flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 flex-1 basis-48 text-sm">{percent < 0 ? "Fatigue élevée aujourd'hui : allège ton renfo." : "Tu es en forme : tu peux charger un peu plus ton renfo."} <span className="text-mute">Les mouvements de compétition ne changent pas.</span></p>
          <button type="button" className="btn-2" onClick={adapt}>{percent > 0 && "+"}{percent} % sur le renfo</button></section>
      ))}

      <div className="space-y-4">{exercises.map((e, i) => {
        const mine = draft.rows.filter((r) => r.we === e.id), ticked = mine.filter((r) => r.done).length, full = ticked === mine.length, active = open === e.id;
        const current = mine.find((r) => !r.done), next = toNumber((current ?? mine[mine.length - 1])?.kg ?? "");
        const last = previous[e.exercise_id];
        const details = [e.rest_seconds > 0 && `Repos ${rest(e.rest_seconds)}`, settings.show_rpe && e.rpe && `RPE ${e.rpe}`, settings.show_tempo && e.tempo && `Tempo ${e.tempo}`].filter(Boolean);
        const help = Boolean(e.exercises.instructions || e.exercises.video_url), plates = Boolean(e.exercises.lift && next);
        const Chip = (id: "aide" | "disques", label: string) => <button type="button" aria-expanded={panel === id} onClick={() => setPanel(panel === id ? null : id)} className={`min-h-11 rounded-full px-4 text-sm font-medium ${panel === id ? "bg-accent text-on-accent" : "bg-field"}`}>{label}</button>;
        return (
          <section key={e.id} id={`ex-${e.id}`} className={`card scroll-mt-4 p-4 ${active ? "border-2 border-accent" : ""}`}>
            <h2><button type="button" aria-expanded={active} onClick={() => reveal(active ? null : e.id)} className="flex min-h-11 w-full items-center gap-3 text-left">
              <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-full font-bold tabular-nums ${full ? "bg-accent text-on-accent" : "bg-field"}`}>{full ? "✓" : i + 1}</span>
              <span className="min-w-0 flex-1"><span className="block leading-tight">{e.exercises.name}</span><span className="block text-sm font-medium text-accent-ink">{prescription(e, best)}</span></span>
              <span className="shrink-0 text-sm font-normal tabular-nums text-mute"><span className="sr-only">Séries faites : </span>{ticked} / {mine.length}</span>
            </button></h2>
            {active && <div className="mt-3 space-y-4">
            {(details.length > 0 || e.comment || last) && <div className="space-y-1 text-sm">
              {e.comment && <p className="whitespace-pre-line text-base">{e.comment}</p>}
              {details.length > 0 && <p className="text-mute">{details.join(" · ")}</p>}
              {last && <p className="text-mute">Dernière fois : {[...last].sort((a, b) => a.set_number - b.set_number).map((x) => `${x.reps ?? "?"}${x.load_kg ? ` × ${show(x.load_kg)} kg` : " reps"}`).join(", ")}</p>}
            </div>}
            {(help || plates) && <div className="flex flex-wrap gap-2">{help && Chip("aide", e.exercises.video_url ? "Consignes et vidéo" : "Consignes")}{plates && Chip("disques", `Disques pour ${num(next!)} kg`)}</div>}
            {panel === "aide" && help && <div className="text-sm"><p className="whitespace-pre-line">{e.exercises.instructions}</p>
              {e.exercises.video_url && <a className="link mt-2 inline-block" href={e.exercises.video_url} target="_blank" rel="noreferrer">Voir la vidéo</a>}</div>}
            {panel === "disques" && plates && <Plates kg={next!} bar={e.exercises.lift === "squat" ? 20 : 0} />}
            {isEmom(e) && <button type="button" className="btn-2 w-full" disabled={Boolean(emom)} onClick={() => startEmom(e.sets, e.exercises.name)}>Lancer le chrono EMOM ({e.sets} min)</button>}
            <div className="space-y-2">
              <div className="grid grid-cols-[2rem_1fr_1fr_3rem] gap-2 text-sm text-mute" aria-hidden><span>{isEmom(e) ? "Min" : "Série"}</span><span className="pl-3">Kg</span><span className="pl-3">Reps</span><span /></div>
              {mine.map((r) => (
                <div key={r.n} className={`grid grid-cols-[2rem_1fr_1fr_3rem] items-center gap-2 ${r.done ? "opacity-70" : ""}`}>
                  <span className={`text-center font-semibold tabular-nums ${r === current ? "text-accent-ink" : ""}`}>{r.n}</span>
                  <input className="field" inputMode="decimal" aria-label={`${e.exercises.name}, série ${r.n}, charge en kg`} value={r.kg} onChange={(ev) => edit(r, { kg: ev.target.value })} />
                  <input className="field" inputMode="numeric" aria-label={`${e.exercises.name}, série ${r.n}, répétitions`} value={r.reps} onChange={(ev) => edit(r, { reps: ev.target.value })} />
                  <button type="button" aria-pressed={r.done} aria-label={`${e.exercises.name}, série ${r.n} faite`}
                    className={`h-11 rounded-lg border text-lg font-bold ${r.done ? "border-accent bg-accent text-on-accent" : "border-line bg-field text-mute"}`}
                    onClick={() => { edit(r, { done: !r.done }); setChoice(e.id); if (!r.done) advance(e); if (!r.done && e.rest_seconds && !isEmom(e) && !emom) setTimer({ end: Date.now() + e.rest_seconds * 1000, total: e.rest_seconds }); }}>✓</button>
                </div>
              ))}
              {isFree(e) && <button type="button" className="btn-2 w-full" onClick={() => addSet(e.id)}>+ Ajouter une série</button>}
            </div></div>}
          </section>
        );
      })}</div>

      <section id="fin" className="card scroll-mt-4 space-y-4">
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
          ? <div className="space-y-2"><p className="text-lg font-semibold text-good">✓ {settings.finish_message}</p>
              <p className="text-sm text-mute">{doneCount} série{doneCount > 1 && "s"} validée{doneCount > 1 && "s"}{lifted > 0 && ` · ${num(Math.round(lifted))} kg soulevés`}</p></div>
          : <button type="button" className="btn w-full" onClick={() => {
              const left = draft.rows.length - doneCount;
              if (left && !window.confirm(`${left} série${left > 1 ? "s ne sont pas cochées" : " n'est pas cochée"}. Terminer quand même ?`)) return;
              setTimer(null); setEmom(null); change({ ...latest.current, finished: true }, true);
            }}>Terminer la séance</button>}
      </section>
      {draft.finished && beaten.map((b) => (
        <section key={b.lift} className="athlete space-y-3"><p className="relative text-sm font-semibold text-accent-ink">Nouveau record</p>
          <p className="relative text-3xl font-extrabold">{LIFTS[b.lift]} · {num(b.kg)} kg</p>
          <p className="relative text-sm text-mute">Ancien record : {num(best[b.lift]!)} kg. Vérifie la charge avant de valider : tes pourcentages en dépendent.</p>
          <ActionForm className="relative space-y-2" action={addRecord.bind(null, userId)} submit="Valider ce record"><input type="hidden" name="lift" value={b.lift} /><input type="hidden" name="kg" value={b.kg} /><input type="hidden" name="date" value={log?.performed_on ?? today(settings.timezone)} /><input type="hidden" name="note" value={workout.title.slice(0, 200)} /></ActionForm></section>
      ))}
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
    <div role="timer" aria-label="Temps de repos" className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 mx-auto max-w-2xl px-3 md:bottom-4">
      <div className="overflow-hidden rounded-2xl bg-solid shadow-xl shadow-black/40">
        <div className="h-1 bg-accent" style={{ width: `${Math.min(100, (left / timer.total) * 100)}%` }} />
        <div className="flex items-center gap-2 p-2 pl-4">
          <span className="mr-auto text-xl font-bold tabular-nums">{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "C'est reparti !"}</span>
          <button className="btn-2" onClick={onAdd}>+15 s</button><button className="btn-2" onClick={onClose}>{left ? "Passer" : "Fermer"}</button>
        </div>
      </div>
    </div>
  );
}
