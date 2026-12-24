"use client";
import { useState } from "react";
import { LIFTS, LIFT_KEYS, type Lift, type Maxes, num, round25, warmup } from "@/lib/lifts";
import { Plates } from "./plates";

const read = (v: string) => { const n = parseFloat(v.replace(",", ".")); return Number.isFinite(n) && n >= 0 && n <= 600 ? n : null; };
const Kg = ({ label, value, set, hint }: { label: string; value: string; set: (v: string) => void; hint?: string }) => (
  <label className="block min-w-0"><span className="label">{label}</span><input className="field text-lg font-semibold" inputMode="decimal" value={value} onChange={(e) => set(e.target.value)} />{hint && <span className="mt-1 block text-xs text-mute">{hint}</span>}</label>
);
const Pick = ({ value, set }: { value: Lift; set: (l: Lift) => void }) => (
  <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Mouvement">{LIFT_KEYS.map((l) => <button key={l} type="button" aria-pressed={l === value} onClick={() => set(l)} className={`min-h-11 rounded-xl px-1 text-sm font-medium ${l === value ? "bg-accent text-on-accent" : "bg-field"}`}>{LIFTS[l]}</button>)}</div>
);

/** Disques, échauffement, pourcentages et max estimé. */
export function Tools({ best }: { best: Maxes }) {
  const [lift, setLift] = useState<Lift>("dips");
  const first = (l: Lift) => num(round25((best[l] || (l === "squat" ? 100 : 40)) * 0.9));
  const [kg, setKg] = useState(() => first("dips"));
  const [bar, setBar] = useState("20");
  const [body, setBody] = useState(""), [load, setLoad] = useState(""), [reps, setReps] = useState("3");
  const target = read(kg), barKg = lift === "squat" ? read(bar) ?? 20 : 0;
  const added = read(load), n = Math.round(Number(reps)), weight = lift === "squat" ? 0 : read(body);
  // Epley, appliqué au poids total (corps + lest) pour les mouvements au poids du corps.
  const estimate = added !== null && weight !== null && n >= 1 && n <= 10 ? Math.max(0, (weight + added) * (n === 1 ? 1 : 1 + n / 30) - weight) : null;
  const max = best[lift];
  return (
    <div className="space-y-4">
      <Pick value={lift} set={(l) => { setLift(l); setKg(first(l)); }} />
      <section className="card space-y-4"><h2>Disques et échauffement</h2>
        <div className="grid grid-cols-2 gap-3"><Kg label={lift === "squat" ? "Barre visée (kg)" : "Lest visé (kg)"} value={kg} set={setKg} />{lift === "squat" && <Kg label="Barre vide (kg)" value={bar} set={setBar} />}</div>
        {target === null ? <p className="text-sm text-mute">Écris une charge entre 0 et 600 kg.</p> : <>
          <Plates kg={target} bar={barKg} />
          {target > barKg && <div><h3 className="label">Montée en charge</h3>
            <ol className="divide-y divide-line">{[...warmup(target, barKg), { kg: target, reps: 0 }].map((s, i) => (
              <li key={i} className="flex justify-between py-2 tabular-nums"><span className={s.reps ? "" : "font-bold text-accent-ink"}>{s.kg ? `${num(s.kg)} kg` : "Poids du corps"}</span><span className={s.reps ? "text-mute" : "font-bold text-accent-ink"}>{s.reps ? `× ${s.reps}` : "Ta barre"}</span></li>))}</ol></div>}
        </>}
      </section>
      <section className="card space-y-3"><h2>Pourcentages de ton max</h2>
        {max ? <><p className="text-sm text-mute">Max {LIFTS[lift].toLowerCase()} : {num(max)} kg. Arrondi à 2,5 kg.</p>
          <dl className="grid grid-cols-3 gap-2">{[95, 90, 85, 80, 75, 70, 65, 60, 55].map((p) => <div key={p} className="rounded-xl bg-field px-3 py-2"><dt className="text-xs text-mute">{p} %</dt><dd className="font-bold tabular-nums">{num(round25((max * p) / 100))} kg</dd></div>)}</dl></>
          : <p className="text-sm text-mute">Ajoute ton record de {LIFTS[lift].toLowerCase()} dans Progrès pour voir ce tableau.</p>}
      </section>
      <section className="card space-y-4"><h2>Estimer mon max</h2>
        <div className="grid grid-cols-2 gap-3"><Kg label={lift === "squat" ? "Barre (kg)" : "Lest (kg)"} value={load} set={setLoad} /><Kg label="Reps (1 à 10)" value={reps} set={setReps} />
          {lift !== "squat" && <Kg label="Ton poids (kg)" value={body} set={setBody} hint="Sert au calcul, n'est pas enregistré." />}</div>
        {estimate !== null && <p>Max estimé : <strong className="text-2xl tabular-nums text-accent-ink">{num(round25(estimate))} kg</strong></p>}
        <p className="text-xs text-mute">Estimation (formule d&apos;Epley), plus fiable entre 1 et 5 reps. Elle ne remplace pas l&apos;avis de ton coach.</p>
      </section>
    </div>
  );
}
