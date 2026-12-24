import Link from "next/link";
import { CheckinCard } from "./checkin";
import { Disc } from "./relief";
import { AthleteCard, Tiles } from "./athlete";
import { Empty, StatusTag } from "./ui";
import { getRecords, getStatLogs } from "@/lib/athlete";
import { maxes, num } from "@/lib/lifts";
import { stats } from "@/lib/stats";
import { prescription } from "@/lib/sets";
import { DAYS, addDays, formatDate, mondayOf, today } from "@/lib/dates";
import { type Event, countdown, eventDates } from "@/lib/events";
import { TREE, schedule } from "@/lib/program";
import { getSettings } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Checkin, Profile, Program } from "@/lib/types";

/** Accueil de l'élève. Le coach affiche le même écran en aperçu. */
export async function StudentHome({ profile }: { profile: Profile }) {
  const s = await getSettings(), supabase = await db(), now = today(s.timezone);
  const [{ data, error }, events, checkin, records, logs, details] = await Promise.all([
    supabase.from("programs").select(TREE).eq("student_id", profile.id).eq("archived", false),
    supabase.from("events").select("*").eq("student_id", profile.id).eq("kind", "competition")
      .or(`starts_on.gte.${now},ends_on.gte.${now}`).order("starts_on").limit(1),
    supabase.from("checkins").select("*").eq("student_id", profile.id).eq("day", now).maybeSingle(),
    getRecords(profile.id), getStatLogs(profile.id),
    supabase.from("student_details").select("nickname, weight_class").eq("student_id", profile.id).maybeSingle(),
  ]);
  const bad = error ?? events.error ?? checkin.error ?? details.error;
  if (bad) throw new Error(bad.message);
  const best = maxes(records), numbers = stats(logs, now), monday = mondayOf(now);
  const goal = (events.data as Event[])[0];
  const all = (data as unknown as Program[]).flatMap((p) => schedule(p, now)).sort((a, b) => a.date.localeCompare(b.date));
  const current = all.filter((p) => p.date === now);
  const next = all.find((p) => p.date > now && p.status !== "faite");
  const missed = all.filter((p) => p.status === "manquee").slice(-3).reverse();
  return (
    <>
      <div className="flex items-center justify-between gap-3"><div>
        <p className="text-sm text-mute first-letter:uppercase">{formatDate(now, true)}</p>
        <h1>{s.welcome_message}</h1>
        <p className="mt-1 font-medium text-accent-ink">{details.data?.nickname || profile.full_name}</p>
      </div><Disc size={84} /></div>
      {all.length > 0 && (
        <ol className="grid grid-cols-7 gap-1.5" aria-label="Ma semaine">
          {DAYS.map((d, i) => {
            const date = addDays(monday, i), mine = all.filter((p) => p.date === date), done = mine.length > 0 && mine.every((p) => p.status === "faite");
            return <li key={d} aria-label={`${d} : ${mine.length ? mine.map((p) => p.workout.title).join(", ") + (done ? ", faite" : "") : "repos"}`} className={`day flex flex-col items-center gap-1 rounded-xl py-2 ${date === now ? "bg-solid outline-2 -outline-offset-2 outline-accent" : "bg-card"}`}>
              <span className="text-[11px] text-mute">{d.slice(0, 3)}</span><span className="text-sm font-bold tabular-nums">{Number(date.slice(8))}</span>
              <span aria-hidden className={`size-2 rounded-full ${done ? "bg-good" : mine.length ? (mine[0].status === "manquee" ? "bg-bad" : mine[0].status === "avant" ? "bg-line" : "bg-accent") : "bg-transparent"}`} /></li>;
          })}
        </ol>
      )}
      {goal && (
        <Link href={`/eleve/competition/${goal.id}`} className="card flex items-center justify-between gap-4">
          <span className="min-w-0"><span className="block text-sm text-mute">Prochaine compétition</span><span className="block font-semibold">{goal.title}</span>
            <span className="block text-sm text-mute">{[eventDates(goal), goal.location].filter(Boolean).join(" · ")}</span></span>
          <span className="shrink-0 text-2xl font-extrabold text-accent-ink">{countdown(goal, now)}</span>
        </Link>
      )}
      {s.show_checkin && profile.health_consent && current.some((c) => c.status === "jour") && <CheckinCard key={JSON.stringify(checkin.data)} today={checkin.data as Checkin | null} />}
      {current.map(({ workout, status, program }) => (
        <section key={workout.id} className="card space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div><h2 className="text-xl">{workout.title}</h2><p className="text-sm text-mute">{program.title}</p></div>
            {status !== "jour" && <StatusTag status={status} />}
          </div>
          <ul className="divide-y divide-line">
            {[...workout.workout_exercises].sort((a, b) => a.position - b.position).map((e) => (
              <li key={e.id} className="flex justify-between gap-4 py-2"><span>{e.exercises.name}</span><span className="shrink-0 text-mute">{prescription(e, best)}</span></li>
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
      {records.length > 0 && <Link href="/eleve/progres" aria-label="Mes records" className="block"><AthleteCard name={profile.full_name} nickname={details.data?.nickname} weightClass={details.data?.weight_class} best={best} /></Link>}
      {numbers.sessions > 0 && <Tiles items={[[String(numbers.sessions), numbers.sessions > 1 ? "séances faites" : "séance faite"], [String(numbers.streak), numbers.streak > 1 ? "semaines d'affilée" : "semaine d'affilée"], [`${num(Math.round(numbers.tonnes * 10) / 10)} t`, "soulevées"]]} />}
      {(s.show_tools || s.show_guides) && <div className="grid grid-cols-2 gap-3">
        {s.show_tools && <Link href="/eleve/outils" className="card block p-4"><span className="block font-semibold">Outils</span><span className="block text-sm text-mute">Disques, échauffement, pourcentages</span></Link>}
        {s.show_guides && <Link href="/eleve/guides" className="card block p-4"><span className="block font-semibold">Guides</span><span className="block text-sm text-mute">Compétition, technique, conseils</span></Link>}
      </div>}
      {s.contact_url && <a className="btn-2 w-full" href={s.contact_url} target="_blank" rel="noreferrer">Contacter mon coach</a>}
    </>
  );
}
