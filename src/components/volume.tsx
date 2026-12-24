"use client";
import { useState } from "react";
import { formatDate } from "@/lib/dates";

/** Volume soulevé par semaine : une barre par semaine, valeur au doigt ou à la souris. */
export function Volume({ weeks }: { weeks: { start: string; kg: number }[] }) {
  const [active, setActive] = useState(weeks.length - 1);
  const max = Math.max(...weeks.map((w) => w.kg)), shown = weeks[active];
  if (!max) return null;
  const fmt = (n: number) => `${n.toLocaleString("fr-FR")} kg`;
  return (
    <figure className="card">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-semibold">Volume par semaine</span>
        <span className="text-sm text-mute"><strong className="text-ink">{fmt(shown.kg)}</strong> · semaine du {formatDate(shown.start)}</span></figcaption>
      <div className="mt-4 flex h-32 items-stretch gap-0.5 border-b border-line">
        {weeks.map((w, i) => (
          <button key={w.start} type="button" aria-label={`Semaine du ${formatDate(w.start)} : ${fmt(w.kg)}`} onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)} className="flex flex-1 items-end justify-center">
            <span className={`w-full max-w-6 rounded-t bg-accent-ink shadow-[inset_4px_0_3px_rgb(255_255_255/0.3),inset_-5px_0_5px_rgb(0_0_0/0.35)] ${i === active ? "" : "opacity-45"}`} style={{ height: `${(w.kg / max) * 100}%` }} />
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-mute"><span>{formatDate(weeks[0].start)}</span><span>Cette semaine</span></div>
      <p className="mt-2 text-xs text-mute">Reps × charge notée (lest ou barre), séries cochées uniquement.</p>
    </figure>
  );
}
