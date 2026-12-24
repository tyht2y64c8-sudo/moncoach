"use client";
import { useState, useTransition } from "react";
import { saveInk } from "@/app/eleve/actions";

const COLORS = [["Orange", "#ff9a4d"], ["Jaune", "#ffd84d"], ["Vert", "#6ee7a0"], ["Turquoise", "#5eead4"], ["Bleu", "#7cc0ff"], ["Violet", "#c4a1ff"], ["Rose", "#ff9ecb"], ["Rouge", "#ff8a80"]];

/** Couleur du texte de son propre écran : un appui l'applique. */
export function InkPicker({ ink }: { ink: string | null }) {
  const [pending, start] = useTransition();
  const [custom, setCustom] = useState(ink ?? "#ffffff");
  const [message, setMessage] = useState<{ ok?: string; error?: string }>({});
  const apply = (value: string | null) => start(async () => { setMessage(await saveInk(value).catch(() => ({ error: "Connexion impossible. Réessaie." }))); });
  const ring = (on: boolean) => (on ? "outline-3 outline-offset-2 outline-accent" : "");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={pending} aria-pressed={!ink} onClick={() => apply(null)} className={`btn-2 ${ring(!ink)}`}>D&apos;origine</button>
        {COLORS.map(([name, hex]) => <button key={hex} type="button" disabled={pending} aria-label={name} aria-pressed={ink === hex} onClick={() => apply(hex)} style={{ background: hex }} className={`size-11 rounded-full ${ring(ink === hex)}`} />)}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-3"><input type="color" value={custom} onChange={(e) => setCustom(e.target.value)} className="size-11 rounded-lg bg-transparent" />Autre couleur</label>
        {custom !== (ink ?? "#ffffff") && <button type="button" className="btn" disabled={pending} onClick={() => apply(custom)}>Appliquer</button>}
      </div>
      <p className="text-sm text-mute">Toi seul vois ce changement. Une couleur trop peu lisible est ajustée automatiquement.</p>
      <p className="min-h-5 text-sm" aria-live="polite">{pending ? "Un instant…" : message.error ? <span className="text-bad">{message.error}</span> : <span className="text-good">{message.ok}</span>}</p>
    </div>
  );
}
