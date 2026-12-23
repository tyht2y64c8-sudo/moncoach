import Link from "next/link";
import { DAYS, formatDate } from "@/lib/dates";
import { schedule } from "@/lib/program";
import type { Program } from "@/lib/types";
import { StatusTag } from "./ui";

/** Programme semaine par semaine, semaine en cours ouverte. */
export function ProgramView({ program, now, link }: { program: Program; now: string; link?: boolean }) {
  const all = schedule(program, now);
  const weeks = [...program.program_weeks].sort((a, b) => a.position - b.position);
  const open = (all.find((p) => p.date >= now) ?? all[all.length - 1])?.week.id;
  return (
    <div className="space-y-3">
      {weeks.map((w) => {
        const items = all.filter((p) => p.week.id === w.id);
        return (
          <details key={w.id} open={w.id === open} className="card">
            <summary className="flex min-h-8 items-center justify-between font-semibold">
              <span>Semaine {w.position}</span>
              <span className="text-sm font-normal text-mute">{items.filter((i) => i.status === "faite").length} / {items.length} faites</span>
            </summary>
            {w.note && <p className="mt-2 text-sm text-mute">{w.note}</p>}
            <ul className="mt-2 divide-y divide-line">
              {items.map(({ workout, date, status }) => {
                const row = (
                  <span className="flex min-h-12 items-center justify-between gap-3 py-2">
                    <span className="min-w-0"><span className="block font-medium">{workout.title}</span><span className="text-sm text-mute">{DAYS[workout.day - 1]} {formatDate(date)}</span></span>
                    <StatusTag status={status} />
                  </span>
                );
                return <li key={workout.id}>{link ? <Link href={`/eleve/seance/${workout.id}`}>{row}</Link> : row}</li>;
              })}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
