"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DAYS, addDays, formatDate, mondayOf } from "@/lib/dates";
import type { Status } from "@/lib/program";
import { Empty, StatusTag } from "./ui";
import { Wheel } from "./wheel";

export type DaySession = { id: string; title: string; program: string; date: string; status: Status; started: boolean; exercises: [string, string][] };
const week = 7;

/** Accueil : les jours défilent, le centre du menu et la séance suivent le jour choisi. */
export function HomeDays({ now, sessions, restMessage, items }: { now: string; sessions: DaySession[]; restMessage: string; items: React.ComponentProps<typeof Wheel>["items"] }) {
  const [day, setDay] = useState(now);
  const strip = useRef<HTMLDivElement>(null);
  // Du début du programme (4 semaines en arrière au plus) à sa fin, par semaines entières.
  const oldest = addDays(mondayOf(now), -4 * week), first = sessions[0]?.date ?? now, last = sessions.at(-1)?.date ?? now;
  const start = mondayOf(first < oldest ? oldest : first < now ? first : now), end = addDays(mondayOf(last > now ? last : now), 6);
  const days: string[] = [];
  for (let d = start; d <= end && days.length < 40 * week; d = addDays(d, 1)) days.push(d);

  const center = (date: string, behavior: ScrollBehavior) => {
    const box = strip.current, el = box?.querySelector<HTMLElement>(`[data-day="${date}"]`);
    if (box && el) box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior });
  };
  // Ouvre la bande sur la semaine en cours.
  useEffect(() => {
    const box = strip.current, el = box?.querySelector<HTMLElement>(`[data-day="${mondayOf(now)}"]`);
    if (box && el) box.scrollLeft = el.offsetLeft - 4;
  }, [now]);
  const choose = (date: string) => { setDay(date); center(date, matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"); };

  const mine = sessions.filter((x) => x.date === day), focus = mine.find((x) => x.status !== "faite") ?? mine[0], isToday = day === now;
  const short = `${DAYS[(new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7].slice(0, 3)} ${formatDate(day)}`;
  return (
    <>
      <Wheel items={items} center={focus
        ? { href: `/eleve/seance/${focus.id}`, top: isToday ? focus.title : `${short} · ${focus.title}`, main: focus.status === "faite" ? "✓ Faite" : focus.started ? "Reprendre" : focus.status === "jour" ? "Go !" : focus.status === "manquee" ? "À faire" : "Voir" }
        : { href: "/eleve/programme", top: !sessions.length ? "Bientôt" : isToday ? "Aujourd'hui" : short, main: sessions.length ? "Repos" : "Prêt ?" }} />
      <section aria-label="Mes jours" className="space-y-3">
        <div className="flex min-h-11 items-center justify-between gap-3"><h2 aria-live="polite" className="first-letter:uppercase">{formatDate(day, true)}</h2>
          {!isToday && <button type="button" className="btn-2" onClick={() => choose(now)}>Aujourd&apos;hui</button>}</div>
        {sessions.length > 0 && <div ref={strip} className="days relative -mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-2 pt-1">
          {days.map((date, i) => {
            const of = sessions.filter((x) => x.date === date), done = of.length > 0 && of.every((x) => x.status === "faite"), on = date === day;
            return <button key={date} type="button" data-day={date} aria-pressed={on} aria-label={`${formatDate(date, true)} : ${of.length ? of.map((x) => x.title).join(", ") + (done ? ", faite" : "") : "repos"}`} onClick={() => choose(date)}
              className={`day flex shrink-0 basis-[calc((100%-2.25rem)/7)] flex-col items-center gap-1 rounded-xl py-2 ${i % week ? "" : "snap-start"} ${on ? "bg-accent text-on-accent" : "bg-solid"} ${date === now && !on ? "outline-2 -outline-offset-2 outline-accent" : ""}`}>
              <span className={`text-[11px] ${on ? "" : "text-mute"}`}>{DAYS[i % week].slice(0, 3)}</span><span className="text-sm font-bold tabular-nums">{Number(date.slice(8))}</span>
              <span aria-hidden className={`size-2 rounded-full ${!of.length ? "bg-transparent" : on ? "bg-on-accent" : done ? "bg-good" : of[0].status === "manquee" ? "bg-bad" : of[0].status === "avant" ? "bg-line" : "bg-accent"}`} /></button>;
          })}
        </div>}
      </section>
      {mine.map((x) => (
        <section key={x.id} className="card space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div><h2 className="text-xl">{x.title}</h2><p className="text-sm text-mute">{isToday ? x.program : `${short} · ${x.program}`}</p></div>
            {x.status !== "jour" && <StatusTag status={x.status} />}
          </div>
          <ul className="divide-y divide-line">{x.exercises.map(([name, what], i) => <li key={i} className="flex justify-between gap-4 py-2"><span>{name}</span><span className="shrink-0 text-mute">{what}</span></li>)}</ul>
          <Link className={x.status === "faite" || x.status === "avenir" ? "btn-2 w-full" : "btn w-full"} href={`/eleve/seance/${x.id}`}>
            {x.status === "faite" ? "Revoir la séance" : x.started ? "Reprendre la séance" : x.status === "jour" ? "Commencer la séance" : x.status === "manquee" ? "Rattraper la séance" : "Ouvrir la séance"}
          </Link>
        </section>
      ))}
      {!mine.length && <Empty>{!sessions.length ? "Ton coach prépare ton programme. Il apparaîtra ici." : isToday ? restMessage : "Repos ce jour-là."}</Empty>}
    </>
  );
}
