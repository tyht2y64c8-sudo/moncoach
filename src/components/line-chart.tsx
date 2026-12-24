"use client";
import { useId, useState } from "react";
import { formatDate } from "@/lib/dates";

type Point = { date: string; value: number };

/** Courbe à une seule série : info-bulle au doigt ou à la souris, et tableau des valeurs. */
export function LineChart({ points, title, unit }: { points: Point[]; title: string; unit: string }) {
  const [active, setActive] = useState<number | null>(null);
  const id = useId();
  const fmt = (v: number) => `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ${unit}`;
  if (!points.length) return null;

  const W = 340, H = 170, L = 38, R = 14, T = 14, B = 26;
  const values = points.map((p) => p.value);
  let min = Math.min(...values), max = Math.max(...values);
  const pad = Math.max((max - min) * 0.15, 1);
  min = Math.max(0, Math.floor(min - pad)); max = Math.ceil(max + pad);
  const times = points.map((p) => Date.parse(p.date));
  const span = times[times.length - 1] - times[0];
  const x = (i: number) => (span ? L + ((times[i] - times[0]) / span) * (W - L - R) : (L + W - R) / 2);
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const ticks = [min, (min + max) / 2, max];
  const last = points.length - 1;
  const shown = active ?? last;

  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setActive(points.reduce((best, _, i) => (Math.abs(x(i) - px) < Math.abs(x(best) - px) ? i : best), 0));
  };
  return (
    <figure className="card">
      <figcaption id={id} className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-mute"><strong className="text-ink">{fmt(points[shown].value)}</strong> · {formatDate(points[shown].date)}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full touch-pan-y" role="img" aria-labelledby={id}
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setActive(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" />
            <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--mute)">{t.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}</text>
          </g>
        ))}
        <text x={x(0)} y={H - 8} textAnchor={span ? "start" : "middle"} fontSize="11" fill="var(--mute)">{formatDate(points[0].date)}</text>
        {span > 0 && <text x={x(last)} y={H - 8} textAnchor="end" fontSize="11" fill="var(--mute)">{formatDate(points[last].date)}</text>}
        {active !== null && <line x1={x(active)} x2={x(active)} y1={T} y2={H - B} stroke="var(--mute)" strokeWidth="1" />}
        <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} fill="none" stroke="var(--accent-ink)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(shown)} cy={y(points[shown].value)} r="5" fill="var(--accent-ink)" stroke="var(--opaque)" strokeWidth="2" />
      </svg>
      <details className="mt-1 text-sm">
        <summary className="py-2 text-mute">Voir les valeurs</summary>
        <table className="w-full"><tbody>
          {[...points].reverse().map((p) => (
            <tr key={p.date} className="border-t border-line"><td className="py-1.5">{formatDate(p.date)}</td><td className="text-right tabular-nums">{fmt(p.value)}</td></tr>
          ))}
        </tbody></table>
      </details>
    </figure>
  );
}
