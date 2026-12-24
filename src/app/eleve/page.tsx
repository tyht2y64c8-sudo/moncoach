import Link from "next/link";
import { Empty, StatusTag } from "@/components/ui";
import { prescription } from "@/lib/sets";
import { DAYS, formatDate, today } from "@/lib/dates";
import { type Event, countdown, eventDates } from "@/lib/events";
import { TREE, schedule } from "@/lib/program";
import { getSettings, requireStudent } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Program } from "@/lib/types";

export default async function Page() {
  const [profile, s] = await Promise.all([requireStudent(), getSettings()]);
  const supabase = await db(), now = today(s.timezone);
  const [{ data, error }, events] = await Promise.all([
    supabase.from("programs").select(TREE).eq("student_id", profile.id).eq("archived", false),
    supabase.from("events").select("*").eq("student_id", profile.id).eq("kind", "competition")
      .or(`starts_on.gte.${now},ends_on.gte.${now}`).order("starts_on").limit(1),
  ]);
  if (error || events.error) throw new Error((error ?? events.error)!.message);
  const goal = (events.data as Event[])[0];
  const all = (data as unknown as Program[]).flatMap((p) => schedule(p, now)).sort((a, b) => a.date.localeCompare(b.date));
  const current = all.filter((p) => p.date === now);
  const next = all.find((p) => p.date > now && p.status !== "faite");
  const missed = all.filter((p) => p.status === "manquee").slice(-3).reverse();
  return (
    <>
      <div>
        <p className="text-sm text-mute first-letter:uppercase">{formatDate(now, true)}</p>
        <h1>{s.welcome_message}</h1>
      </div>
      {goal && (
        <Link href="/eleve/calendrier" className="card flex items-center justify-between gap-4">
          <span className="min-w-0"><span className="block text-sm text-mute">Prochaine compétition</span><span className="block font-semibold">{goal.title}</span>
            <span className="block text-sm text-mute">{[eventDates(goal), goal.location].filter(Boolean).join(" · ")}</span></span>
          <span className="shrink-0 text-2xl font-extrabold text-accent-ink">{countdown(goal, now)}</span>
        </Link>
      )}
      {current.map(({ workout, status, program }) => (
        <section key={workout.id} className="card space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div><h2 className="text-xl">{workout.title}</h2><p className="text-sm text-mute">{program.title}</p></div>
            {status !== "jour" && <StatusTag status={status} />}
          </div>
          <ul className="divide-y divide-line">
            {[...workout.workout_exercises].sort((a, b) => a.position - b.position).map((e) => (
              <li key={e.id} className="flex justify-between gap-4 py-2"><span>{e.exercises.name}</span><span className="shrink-0 text-mute">{prescription(e)}</span></li>
            ))}
          </ul>
          <Link className={status === "faite" ? "btn-2 w-full" : "btn w-full"} href={`/eleve/seance/${workout.id}`}>
            {status === "faite" ? "Revoir la séance" : workout.workout_logs.length ? "Reprendre la séance" : "Commencer la séance"}
          </Link>
        </section>
      ))}
      {!current.length && <Empty>{all.length ? s.rest_day_message : "Ton coach prépare ton programme. Il apparaîtra ici."}</Empty>}
      {next && (
        <section className="space-y-2">
          <h2>Prochaine séance</h2>
          <Link href={`/eleve/seance/${next.workout.id}`} className="card flex items-center justify-between gap-3">
            <span className="font-medium">{next.workout.title}</span>
            <span className="text-sm text-mute">{DAYS[next.workout.day - 1]} {formatDate(next.date)}</span>
          </Link>
        </section>
      )}
      {missed.length > 0 && (
        <section className="space-y-2">
          <h2>À rattraper</h2>
          {missed.map((m) => (
            <Link key={m.workout.id} href={`/eleve/seance/${m.workout.id}`} className="card flex items-center justify-between gap-3">
              <span className="font-medium">{m.workout.title}</span><span className="text-sm text-mute">prévue le {formatDate(m.date)}</span>
            </Link>
          ))}
        </section>
      )}
      {s.contact_url && <a className="btn-2 w-full" href={s.contact_url} target="_blank" rel="noreferrer">Contacter mon coach</a>}
    </>
  );
}
