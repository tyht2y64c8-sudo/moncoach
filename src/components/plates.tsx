import { useId } from "react";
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
  // Vue de trois quarts : chaque disque a une tranche et une face, le plus lourd au fond.
  const step = 17, width = Math.max(190, 70 + list.length * step), id = useId();
  return (
    <div>
      <svg viewBox={`0 0 ${width} 112`} className="h-32 max-w-full" role="img" aria-label={words || "Aucun disque"}>
        <defs>
          <linearGradient id={`${id}s`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".3" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".6" /></linearGradient>
          <linearGradient id={`${id}f`} x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".4" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".35" /></linearGradient>
          <linearGradient id={`${id}m`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#8a8a94" /><stop offset=".3" stopColor="#f4f4f7" /><stop offset="1" stopColor="#55555e" /></linearGradient>
        </defs>
        <ellipse cx={34 + (list.length * step) / 2} cy="106" rx={26 + (list.length * step) / 2} ry="4" fill="#000" opacity=".4" />
        <rect x="0" y="48" width="30" height="8" rx="2" fill={`url(#${id}m)`} />
        <rect x="16" y="41" width="8" height="22" rx="3" fill={`url(#${id}m)`} />
        <rect x="24" y="47" width={width - 34} height="10" fill={`url(#${id}m)`} />
        {list.map(([w, color, r], i) => {
          const x = 36 + i * step, t = 11, rx = r * 0.3, body = `M${x} ${52 - r}H${x + t}A${rx} ${r} 0 0 1 ${x + t} ${52 + r}H${x}A${rx} ${r} 0 0 1 ${x} ${52 - r}Z`;
          return (
            <g key={i} data-kg={w}>
              <path d={body} fill={color} /><path d={body} fill={`url(#${id}s)`} />
              <ellipse cx={x + t} cy="52" rx={rx} ry={r} fill={color} stroke="rgb(0 0 0 / .4)" />
              <ellipse cx={x + t} cy="52" rx={rx} ry={r} fill={`url(#${id}f)`} />
              <ellipse cx={x + t} cy="52" rx={rx * 0.72} ry={r * 0.72} fill="none" stroke="rgb(0 0 0 / .3)" />
              <ellipse cx={x + t} cy="52" rx={rx * 0.3 + 1} ry={r * 0.2 + 4} fill="#c9c9d1" stroke="rgb(0 0 0 / .4)" />
            </g>
          );
        })}
        <rect x={(list.length ? 47 : 24) + Math.max(0, list.length - 1) * step} y="47" width={width - 12 - (list.length ? 47 : 24) - Math.max(0, list.length - 1) * step} height="10" fill={`url(#${id}m)`} />
        <ellipse cx={width - 12} cy="52" rx="2" ry="5" fill="#d9d9e0" />
      </svg>
      <p className="text-sm"><strong>{words || (bar ? "Barre seule" : "Poids du corps")}</strong>{words && <span className="text-mute">{bar ? ` de chaque côté · barre de ${num(bar)} kg` : " à la ceinture"}</span>}</p>
      {left > 0 && <p className="text-sm text-mute">Il manque {num(left)} kg{bar ? " par côté" : ""} : pas de disque plus petit que 1,25 kg.</p>}
    </div>
  );
}
