"use client";
import Link from "next/link";
import { useState } from "react";
import { DAYS, addDays, formatDate, mondayOf } from "@/lib/dates";
import { type CalendarItem, KINDS } from "@/lib/events";
import { StatusTag } from "./ui";

const DOT = { faite: "bg-good", manquee: "bg-bad", avant: "bg-line", jour: "bg-accent", avenir: "bg-mute" };
const covers = (i: CalendarItem, day: string) => i.date <= day && (i.end ?? i.date) >= day;
const shift = (month: string, n: number) => { const [y, m] = month.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };

/** Calendrier du mois : point = séance, case colorée = compétition, case entourée = test ou autre date. */
export function Calendar({ items, now }: { items: CalendarItem[]; now: string }) {
  const [day, setDay] = useState(now);
  const [month, setMonth] = useState(now.slice(0, 7));
  const go = (m: string) => { setMonth(m); setDay(m === now.slice(0, 7) ? now : `${m}-01`); };
  const first = mondayOf(`${month}-01`), end = addDays(`${shift(month, 1)}-01`, -1);
  const days: string[] = []; for (let d = first; d <= end || days.length % 7; d = addDays(d, 1)) days.push(d);
  const list = items.filter((i) => covers(i, day));
  const name = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="btn-2 px-4" aria-label="Mois précédent" onClick={() => go(shift(month, -1))}>‹</button>
        <h2 className="first-letter:uppercase" aria-live="polite">{name}</h2>
        <button type="button" className="btn-2 px-4" aria-label="Mois suivant" onClick={() => go(shift(month, 1))}>›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {DAYS.map((d) => <span key={d} className="text-xs text-mute" aria-hidden>{d.slice(0, 1)}</span>)}
        {days.map((d) => {
          if (d.slice(0, 7) !== month) return <span key={d} />;
          const mine = items.filter((i) => covers(i, d)), comp = mine.some((i) => i.kind === "competition"), other = mine.some((i) => i.kind === "test" || i.kind === "autre");
          const sessions = mine.filter((i) => i.kind === "seance");
          return (
            <button key={d} type="button" aria-pressed={d === day} aria-label={`${formatDate(d, true)}${mine.length ? ` : ${mine.map((i) => i.title).join(", ")}` : ""}`} onClick={() => setDay(d)}
              className={`flex h-12 flex-col items-center justify-center gap-1 rounded-xl text-sm tabular-nums ${comp ? "bg-accent font-bold text-on-accent" : other ? "font-semibold ring-1 ring-inset ring-accent" : ""} ${d === day ? "outline-2 outline-offset-1 outline-ink" : ""} ${d === now && !comp ? "font-bold text-accent-ink" : ""}`}>
              {Number(d.slice(8))}
              <span className="flex h-1.5 gap-0.5">{sessions.slice(0, 3).map((i, n) => <span key={n} className={`size-1.5 rounded-full ${comp ? "bg-on-accent" : DOT[i.status!]}`} />)}</span>
            </button>
          );
        })}
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">
        <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-mute" />Séance</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-accent" />Compétition</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded ring-1 ring-inset ring-accent" />Test ou autre date</span>
      </p>
      <div className="border-t border-line pt-4">
        <h3 className="text-sm text-mute first-letter:uppercase">{formatDate(day, true)}</h3>
        {!list.length && <p className="mt-2">Rien de prévu.</p>}
        <ul className="divide-y divide-line">
          {list.map((i, n) => {
            const body = <><span className="min-w-0"><span className="block font-medium">{i.title}</span>{i.sub && <span className="block text-sm text-mute">{i.sub}</span>}
              {i.notes && <span className="mt-1 block whitespace-pre-line text-sm">{i.notes}</span>}</span>
              {i.status ? <StatusTag status={i.status} /> : i.kind !== "seance" && <span className="shrink-0 text-sm font-medium text-accent-ink">{KINDS[i.kind]}</span>}</>;
            const c = "flex min-h-12 items-start justify-between gap-3 py-3";
            return <li key={n}>{i.href ? <Link href={i.href} className={c}>{body}</Link> : <div className={c}>{body}</div>}</li>;
          })}
        </ul>
      </div>
    </div>
  );
}
