"use client";
import Link from "next/link";
import { useState } from "react";
import { addDays, formatDate, weekday } from "@/lib/dates";
import { type Planned, progress } from "@/lib/program";
import type { Program } from "@/lib/types";
import { StatusTag } from "./ui";

/** Programme : l'avancement, une semaine à la fois, une carte par séance. */
export function ProgramView({ program, now, link }: { program: Program; now: string; link?: boolean }) {
  const { all, done, total } = progress([program], now);
  const weeks = [...program.program_weeks].sort((a, b) => a.position - b.position);
  const live = (all.find((p) => p.date >= now) ?? all[all.length - 1])?.week.id;
  const [chosen, setChosen] = useState(live);
  const week = weeks.find((w) => w.id === chosen) ?? weeks[0];
  if (!week) return null;
  const of = (id: string) => all.filter((p) => p.week.id === id), items = of(week.id);
  const monday = program.start_date && addDays(program.start_date, (week.position - 1) * 7 + (program.shift_days ?? 0));
  return (
    <div className="space-y-4">
      {total > 0 && <div>
        <p className="mb-2 flex justify-between text-sm"><span className="font-semibold">{done} / {total} séances</span><span className="tabular-nums text-mute">{Math.round((done / total) * 100)} %</span></p>
        <div aria-hidden className="tube h-2.5 overflow-hidden rounded-full bg-field"><div className="h-full rounded-full bg-accent" style={{ width: `${(done / total) * 100}%` }} /></div>
      </div>}
      {weeks.length > 1 && <div role="group" aria-label="Semaines" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 pt-1">
        {weeks.map((w) => {
          const mine = of(w.id), ok = mine.length > 0 && mine.every((p) => p.status === "faite"), on = w.id === week.id;
          return <button key={w.id} type="button" aria-pressed={on} aria-label={`Semaine ${w.position}${ok ? ", terminée" : w.id === live ? ", en cours" : ""}`} onClick={() => setChosen(w.id)}
            className={`relative size-12 shrink-0 rounded-full font-bold ${on ? "bg-accent text-on-accent" : "bg-solid"} ${ok && !on ? "text-good" : ""}`}>{ok ? "✓" : `S${w.position}`}
            {w.id === live && !on && <span aria-hidden className="absolute right-0.5 top-0.5 size-2.5 rounded-full bg-accent" />}</button>;
        })}</div>}
      <div><h2>Semaine {week.position}</h2>
        {monday && <p className="text-sm text-mute">Du {formatDate(monday)} au {formatDate(addDays(monday, 6))}</p>}
        {week.note && <p className="mt-2 whitespace-pre-line">{week.note}</p>}</div>
      {!items.length && <p className="text-mute">Pas de séance cette semaine.</p>}
      <ul className="space-y-4">{items.map((p) => <li key={p.workout.id}><SessionCard p={p} link={link} /></li>)}</ul>
    </div>
  );
}

function SessionCard({ p: { workout, date, status }, link }: { p: Planned; link?: boolean }) {
  const names = [...(workout.workout_exercises ?? [])].sort((a, b) => a.position - b.position).map((e) => e.exercises.name);
  const today = status === "jour", look = `card block p-4 ${today ? "border-2 border-accent" : ""}`;
  const body = (
    <>
      <span className="flex items-center gap-4">
        <span aria-hidden className={`day flex size-14 shrink-0 flex-col items-center justify-center rounded-xl leading-none ${today ? "bg-accent text-on-accent" : "bg-field"}`}>
          <span className="text-xs">{weekday(date).slice(0, 3)}</span><span className="mt-1 text-lg font-extrabold tabular-nums">{Number(date.slice(8))}</span></span>
        <span className="min-w-0 flex-1"><span className="sr-only">{weekday(date)} {formatDate(date)} : </span>
          <span className="block text-lg font-semibold leading-tight">{workout.title}</span>
          {status !== "avenir" && <StatusTag status={status} />}
          {names.length > 0 && <span className="mt-0.5 line-clamp-2 text-sm text-mute">{names.slice(0, 3).join(", ")}{names.length > 3 && ` et ${names.length - 3} de plus`}</span>}</span>
        {link && !today && <span aria-hidden className="text-2xl leading-none text-mute">›</span>}
      </span>
      {link && today && <span className="btn mt-4 w-full">{workout.workout_logs.length ? "Reprendre la séance" : "Commencer la séance"}</span>}
    </>
  );
  return link ? <Link href={`/eleve/seance/${workout.id}`} className={look}>{body}</Link> : <div className={look}>{body}</div>;
}
