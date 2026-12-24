"use client";
import { useState } from "react";
import { saveCheckin } from "@/app/eleve/actions";
import type { Checkin } from "@/lib/types";
import { ActionForm } from "./form";

const ROWS = [
  ["fatigue", "Fatigue", ["Faible", "Moyenne", "Élevée"], [1, 2, 3]],
  ["sleep", "Sommeil", ["Bon", "Moyen", "Mauvais"], [3, 2, 1]],
  ["joints", "Articulations", ["Rien", "Gêne", "Douleur"], [1, 2, 3]],
] as const;

export function CheckinCard({ today }: { today: Checkin | null }) {
  const [open, setOpen] = useState(!today);
  const [v, setV] = useState<Record<string, number>>(today ? { fatigue: today.fatigue, sleep: today.sleep, joints: today.joints } : {});
  if (today && !open) {
    return (
      <section className="card flex items-center justify-between gap-3">
        <div className="min-w-0"><p className="font-semibold">Ta forme du jour</p><p className="text-sm text-mute">{ROWS.map(([k, label, words, values]) => `${label} : ${words[(values as readonly number[]).indexOf(today[k])].toLowerCase()}`).join(" · ")}</p></div>
        <button type="button" className="btn-2 shrink-0" onClick={() => setOpen(true)}>Modifier</button>
      </section>
    );
  }
  return (
    <section className="card space-y-4"><h2>Comment tu te sens ?</h2>
      <ActionForm action={async (p, d) => { const r = await saveCheckin(p, d); if (r.ok) setOpen(false); return r; }} submit="Valider ma forme" quiet>
        {ROWS.map(([k, label, words, values]) => (
          <fieldset key={k}><legend className="label">{label}</legend><input type="hidden" name={k} value={v[k] ?? ""} />
            <div className="grid grid-cols-3 gap-1.5">{words.map((w, i) => <button key={w} type="button" aria-label={`${label} : ${w}`} aria-pressed={v[k] === values[i]} onClick={() => setV({ ...v, [k]: values[i] })} className={`min-h-11 rounded-xl text-sm font-medium ${v[k] === values[i] ? "bg-accent text-on-accent" : "bg-field"}`}>{w}</button>)}</div></fieldset>
        ))}
        {v.joints === 3 && <p className="text-sm">Ne force pas sur une douleur : préviens ton coach avant de commencer.</p>}
      </ActionForm>
    </section>
  );
}
