"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { placeProgram } from "@/app/eleve/actions";
import { addDays, formatDate, weekday } from "@/lib/dates";
import type { Status } from "@/lib/program";

export type Spot = { id: string; week: number; title: string; date: string; status: Status };

/** « Où en es-tu ? » : l'élève choisit sa semaine et sa séance, le programme se cale sur le jour voulu. */
export function Place({ program, title, now, spots, ask }: { program: string; title: string; now: string; spots: Spot[]; ask?: boolean }) {
  const box = useRef<HTMLDialogElement>(null), key = `place:${program}`;
  const guess = spots.find((x) => x.status === "jour" || x.status === "avenir") ?? spots.find((x) => x.status !== "faite");
  const soon = guess && guess.date >= now && guess.date <= addDays(now, 14) ? guess.date : now;
  // Les 7 prochains jours, plus la date prévue si elle est plus loin.
  const days = Array.from({ length: 7 }, (_, i) => addDays(now, i)); if (!days.includes(soon)) days.push(soon);
  const [week, setWeek] = useState(guess?.week ?? 1), [spot, setSpot] = useState(guess?.id ?? ""), [on, setOn] = useState(soon);
  const [error, setError] = useState(""), [busy, start] = useTransition();
  const open = () => { setWeek(guess?.week ?? 1); setSpot(guess?.id ?? ""); setOn(soon); setError(""); box.current?.showModal(); };
  useEffect(() => {
    // Une fois par jour tant que l'élève n'a pas répondu, et jamais par-dessus un autre pop-up.
    try { if (!ask || (localStorage.getItem(key) ?? "") >= now) return; } catch { return; }
    const id = setInterval(() => { if (!document.querySelector("dialog[open]")) { clearInterval(id); box.current?.showModal(); } }, 500);
    return () => clearInterval(id);
  }, [ask, key, now]);
  if (!guess) return null;
  const later = () => { try { localStorage.setItem(key, now); } catch { /* stockage indisponible */ } };
  const weeks = [...new Set(spots.map((x) => x.week))], picked = spots.find((x) => x.id === spot);
  const save = () => start(async () => {
    const r = await placeProgram(program, spot, on).catch(() => ({ error: "Pas de connexion. Réessaie." }));
    if (r?.error) return setError(r.error);
    later(); box.current?.close();
  });
  const pill = (active: boolean) => `shrink-0 rounded-full px-4 font-bold min-h-11 ${active ? "bg-accent text-on-accent" : "bg-field"}`;
  return (
    <>
      <button type="button" className="link min-h-11 text-left text-sm" onClick={open}>Pas la bonne séance ? Recaler mon programme</button>
      <dialog ref={box} aria-labelledby={`ou-${program}`} className="popup" onClose={later}>
        <p className="text-sm font-semibold text-accent-ink">📍 {title}</p>
        <h2 id={`ou-${program}`} className="mt-1 text-2xl font-extrabold">Où en es-tu ?</h2>
        <p className="mt-1 text-mute">Choisis ta prochaine séance : ton programme se cale dessus.</p>
        <div role="group" aria-label="Ta semaine" className="mt-5"><p className="label">Ta semaine</p>
          <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-2">{weeks.map((w) => <button key={w} type="button" aria-label={`Semaine ${w}`} aria-pressed={w === week} className={pill(w === week)}
            onClick={() => { setWeek(w); setSpot(spots.find((x) => x.week === w && x.status !== "faite")?.id ?? ""); }}>S{w}</button>)}</div></div>
        <fieldset className="mt-4"><legend className="label">Ta prochaine séance</legend>
          <div className="space-y-2">{spots.filter((x) => x.week === week).map((x) => (
            <label key={x.id} className={`flex min-h-12 items-center gap-3 rounded-xl bg-field px-4 py-2 ${x.status === "faite" ? "opacity-60" : ""} ${x.id === spot ? "outline-2 outline-accent" : ""}`}>
              <input type="radio" name={`seance-${program}`} checked={x.id === spot} disabled={x.status === "faite"} onChange={() => setSpot(x.id)} className="size-5 shrink-0 accent-accent" />
              <span className="min-w-0 flex-1 font-medium">{x.title}</span>{x.status === "faite" && <span className="shrink-0 text-sm text-good">✓ Faite</span>}</label>))}</div></fieldset>
        <div role="group" aria-label="Tu la fais quand ?" className="mt-5"><p className="label">Tu la fais quand ?</p>
          <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-2">{days.map((d, i) => <button key={d} type="button" aria-pressed={d === on} className={pill(d === on)} onClick={() => setOn(d)}>{i === 0 ? "Aujourd'hui" : i === 1 ? "Demain" : `${weekday(d).slice(0, 3)} ${Number(d.slice(8))}`}</button>)}</div></div>
        <p className="mt-3 text-sm text-mute">{picked ? <><b className="text-ink">S{picked.week} · {picked.title}</b> le {formatDate(on, true)}. Les suivantes gardent le même écart entre elles.</> : "Toutes les séances de cette semaine sont faites : choisis la suivante."}</p>
        <div className="mt-5 space-y-3"><button type="button" className="btn w-full" disabled={!picked || busy} onClick={save}>{busy ? "Un instant…" : "Caler mon programme"}</button>
          <button type="button" className="btn-2 w-full" onClick={() => box.current?.close()}>Plus tard</button></div>
        <p role="status" className="mt-2 text-sm text-bad">{error}</p>
      </dialog>
    </>
  );
}
