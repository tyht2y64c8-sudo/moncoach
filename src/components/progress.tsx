import type { WorkoutLog } from "@/lib/types";
import { LineChart } from "./line-chart";
import { Empty } from "./ui";

/** Charge maximale validée par exercice et par jour. */
export function ProgressCharts({ logs }: { logs: WorkoutLog[] }) {
  const series = new Map<string, { name: string; days: Map<string, number> }>();
  for (const l of logs) for (const s of l.set_logs) {
    if (!s.done || !s.load_kg) continue;
    const entry = series.get(s.exercise_id ?? s.exercise_name) ?? { name: s.exercise_name, days: new Map() };
    entry.days.set(l.performed_on, Math.max(entry.days.get(l.performed_on) ?? 0, Number(s.load_kg)));
    series.set(s.exercise_id ?? s.exercise_name, entry);
  }
  const list = [...series.values()].sort((a, b) => b.days.size - a.days.size || a.name.localeCompare(b.name));
  if (!list.length) return <Empty>Les courbes de charge apparaîtront après la première séance enregistrée.</Empty>;
  const chart = (x: (typeof list)[number]) => (
    <LineChart key={x.name} title={x.name} unit="kg" points={[...x.days].sort(([a], [b]) => a.localeCompare(b)).map(([date, value]) => ({ date, value }))} />
  );
  return (
    <div className="space-y-4">
      <p className="text-sm text-mute">Charge la plus lourde validée, par jour.</p>
      {list.slice(0, 4).map(chart)}
      {list.length > 4 && <details><summary className="py-2 text-mute">Autres exercices ({list.length - 4})</summary><div className="mt-2 space-y-4">{list.slice(4).map(chart)}</div></details>}
    </div>
  );
}
