import { num } from "@/lib/lifts";

// Disques calibrés de compétition : [kg, couleur, rayon].
const PLATES: [number, string, number][] = [[25, "#d3222a", 46], [20, "#1f57c3", 46], [15, "#f0b400", 41], [10, "#1f9d55", 35], [5, "#e9e9ec", 27], [2.5, "#3a3a41", 21], [1.25, "#a9a9b2", 17]];

export function split(kg: number) {
  const list: [number, string, number][] = [];
  let left = kg;
  for (const p of PLATES) while (left >= p[0] - 0.001) { list.push(p); left -= p[0]; }
  return { list, left: Math.round(left * 100) / 100 };
}

/** Disques à charger. bar = 0 pour la ceinture de lest, sinon poids de la barre (disques par côté). */
export function Plates({ kg, bar = 0 }: { kg: number; bar?: number }) {
  if (kg < bar || kg > 600) return <p className="text-sm text-mute">{kg < bar ? `La barre seule pèse déjà ${num(bar)} kg.` : "Charge trop élevée."}</p>;
  const { list, left } = split(bar ? (kg - bar) / 2 : kg);
  const count = new Map<number, number>();
  for (const [w] of list) count.set(w, (count.get(w) ?? 0) + 1);
  const words = [...count].map(([w, n]) => `${n} × ${num(w)}`).join(" + ");
  const width = 34 + list.length * 15;
  return (
    <div>
      <svg viewBox={`0 0 ${Math.max(150, width)} 100`} className="h-24 max-w-full" role="img" aria-label={words || "Aucun disque"}>
        <rect x="0" y="47" width={Math.max(150, width)} height="6" rx="3" fill="#8b8b95" />
        <rect x="14" y="41" width="6" height="18" rx="2" fill="#c9c9d1" />
        {list.map(([w, color, r], i) => <rect key={i} x={22 + i * 15} y={50 - r} width="13" height={r * 2} rx="3" fill={color} stroke="rgb(0 0 0 / .45)" data-kg={w} />)}
      </svg>
      <p className="text-sm"><strong>{words || (bar ? "Barre seule" : "Poids du corps")}</strong>{words && <span className="text-mute">{bar ? ` de chaque côté · barre de ${num(bar)} kg` : " à la ceinture"}</span>}</p>
      {left > 0 && <p className="text-sm text-mute">Il manque {num(left)} kg{bar ? " par côté" : ""} : pas de disque plus petit que 1,25 kg.</p>}
    </div>
  );
}
