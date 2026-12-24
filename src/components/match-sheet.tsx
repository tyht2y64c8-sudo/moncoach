"use client";
import { useState } from "react";
import { saveAttempts } from "@/app/athlete-actions";
import { type Attempt, LIFTS, LIFT_KEYS, type Lift, type Maxes, bestAttempts, num, suggested, total, warmup } from "@/lib/lifts";
import type { ActionResult } from "@/lib/types";

type Cell = { lift: Lift; n: number; kg: string; good: boolean | null };
const value = (v: string) => { const n = parseFloat(v.replace(",", ".")); return Number.isFinite(n) ? n : null; };

/** Feuille de match : trois essais par mouvement, prévus puis validés le jour J. */
export function MatchSheet({ event, attempts, best }: { event: string; attempts: Attempt[]; best: Maxes }) {
  const [cells, setCells] = useState<Cell[]>(() => LIFT_KEYS.flatMap((lift) => [1, 2, 3].map((n) => {
    const a = attempts.find((x) => x.lift === lift && x.n === n);
    return { lift, n, kg: a?.kg == null ? "" : num(Number(a.kg)), good: a?.good ?? null };
  })));
  const [state, setState] = useState<ActionResult>({});
  const [busy, setBusy] = useState(false), [dirty, setDirty] = useState(false);
  const edit = (next: Cell[]) => { setCells(next); setDirty(true); setState({}); };
  const patch = (c: Cell, p: Partial<Cell>) => edit(cells.map((x) => (x === c ? { ...x, ...p } : x)));
  const list = cells.map((c) => ({ ...c, kg: value(c.kg) }));
  const planned: Maxes = {};
  for (const c of list) if (c.kg !== null) planned[c.lift] = Math.max(planned[c.lift] ?? 0, c.kg);
  const done = bestAttempts(list), started = list.some((c) => c.good !== null);
  const save = async () => {
    setBusy(true);
    const r = await saveAttempts(event, cells).catch(() => ({ error: "Connexion impossible. Tes essais sont toujours à l'écran." }) as ActionResult);
    setBusy(false); setState(r); if (r.ok) setDirty(false);
  };
  const openers = LIFT_KEYS.map((l) => [l, list.find((c) => c.lift === l && c.n === 1)?.kg] as const).filter(([, kg]) => kg);
  return (
    <div className="space-y-4">
      <div className="space-y-4">
        {LIFT_KEYS.map((lift) => (
          <fieldset key={lift}>
            <legend className="mb-1.5 flex w-full items-center justify-between gap-2"><span className="font-semibold">{LIFTS[lift]}</span>
              {best[lift] !== undefined && <span className="text-sm text-mute">max {num(best[lift])} kg</span>}</legend>
            <div className="grid grid-cols-3 gap-2">
              {cells.filter((c) => c.lift === lift).map((c) => (
                <div key={c.n} className={`rounded-xl border p-2 ${c.good === true ? "border-good" : c.good === false ? "border-bad" : "border-line"}`}>
                  <label className="block"><span className="block text-xs text-mute">Essai {c.n}</span>
                    <input className="w-full bg-transparent py-1 text-xl font-bold tabular-nums outline-none" inputMode="decimal" placeholder="—" aria-label={`${LIFTS[lift]}, essai ${c.n}, charge en kg`} value={c.kg} onChange={(e) => patch(c, { kg: e.target.value })} /></label>
                  <div className="grid grid-cols-2 gap-1">
                    {([[true, "✓", "validé", "bg-good"], [false, "✕", "refusé", "bg-bad"]] as const).map(([v, icon, word, color]) => (
                      <button key={word} type="button" disabled={value(c.kg) === null} aria-pressed={c.good === v} aria-label={`${LIFTS[lift]}, essai ${c.n} ${word}`} onClick={() => patch(c, { good: c.good === v ? null : v })}
                        className={`min-h-9 rounded-lg font-bold ${c.good === v ? `${color} text-bg` : "bg-field text-mute"}`}>{icon}</button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl bg-field px-4 py-3">
        <span><span className="block text-xs text-mute">Total visé</span><strong className="text-xl tabular-nums">{num(total(planned))} kg</strong></span>
        <span className="text-right"><span className="block text-xs text-mute">Total validé</span><strong className={`text-xl tabular-nums ${started ? "text-good" : ""}`}>{started ? `${num(total(done))} kg` : "—"}</strong></span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn" disabled={busy || !dirty} onClick={save}>{busy ? "Un instant…" : "Enregistrer la feuille"}</button>
        {total(best) > 0 && !started && <button type="button" className="btn-2" onClick={() => {
          if (cells.some((c) => c.kg) && !window.confirm("Remplacer les essais déjà écrits ?")) return;
          edit(cells.map((c) => (best[c.lift] ? { ...c, kg: num(suggested(best[c.lift]!)[c.n - 1]) } : c)));
        }}>Proposer des essais</button>}
        <span aria-live="polite" className="text-sm">{state.error ? <span className="text-bad">{state.error}</span> : state.ok ? <span className="text-good">{state.ok}</span> : dirty && <span className="text-mute">Non enregistré</span>}</span>
      </div>
      {openers.length > 0 && <details><summary className="py-1 text-sm text-mute">Échauffement vers la première barre</summary>
        <ul className="mt-2 space-y-2 text-sm">{openers.map(([l, kg]) => (
          <li key={l}><strong>{LIFTS[l]}</strong><br /><span className="tabular-nums">{warmup(kg!, l === "squat" ? 20 : 0).map((s) => `${s.kg ? `${num(s.kg)} kg` : "PDC"} × ${s.reps}`).join(" → ")} → <strong>{num(kg!)} kg</strong></span></li>))}</ul>
        <p className="mt-2 text-xs text-mute">Dernier palier 15 à 20 minutes avant ton passage.</p></details>}
    </div>
  );
}
