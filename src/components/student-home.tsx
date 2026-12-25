import Link from "next/link";
import { Place } from "./place";
import { HomeDays } from "./home-days";
import { AthleteCard, Tiles } from "./athlete";
import { countUnread, getRecords, getStatLogs, getWeightClass } from "@/lib/athlete";
import { maxes, num } from "@/lib/lifts";
import { stats } from "@/lib/stats";
import { prescription } from "@/lib/sets";
import { formatDate, today, weekday } from "@/lib/dates";
import { type Event, countdown, eventDates } from "@/lib/events";
import { TREE, mustAsk, schedule, spots } from "@/lib/program";
import { getSettings } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Profile, Program } from "@/lib/types";

/** Accueil de l'élève. Le coach affiche le même écran en aperçu. */
export async function StudentHome({ profile, live }: { profile: Profile; live?: boolean }) {
  const s = await getSettings(), supabase = await db(), now = today(s.timezone);
  const [{ data, error }, events, records, logs, details, unread] = await Promise.all([
    supabase.from("programs").select(TREE).eq("student_id", profile.id).eq("archived", false),
    supabase.from("events").select("*").eq("student_id", profile.id).eq("kind", "competition")
      .or(`starts_on.gte.${now},ends_on.gte.${now}`).order("starts_on").limit(1),
    getRecords(profile.id), getStatLogs(profile.id),
    supabase.from("student_details").select("nickname").eq("student_id", profile.id).maybeSingle(),
    s.show_messages ? countUnread(profile.id) : 0,
  ]);
  const bad = error ?? events.error ?? details.error;
  if (bad) throw new Error(bad.message);
  const best = maxes(records), numbers = stats(logs, now);
  const goal = (events.data as Event[])[0];
  const programs = data as unknown as Program[];
  const all = programs.flatMap((p) => schedule(p, now)).sort((a, b) => a.date.localeCompare(b.date));
  const next = all.find((p) => p.date > now && p.status !== "faite");
  const missed = all.filter((p) => p.status === "manquee").slice(-3).reverse();
  return (
    <>
      <div>
        <h1>{s.welcome_message}</h1>
        <p className="mt-1 font-medium text-accent-ink">{details.data?.nickname || profile.full_name}</p>
      </div>
      <HomeDays now={now} restMessage={s.rest_day_message}
        sessions={all.map(({ workout, status, program, date }) => ({
          id: workout.id, title: workout.title, program: program.title, date, status, started: workout.workout_logs.length > 0,
          exercises: [...workout.workout_exercises].sort((a, b) => a.position - b.position).map((e) => [e.exercises.name, prescription(e, best)]),
        }))}
        items={[
          { href: "/eleve/programme", label: "Programme" }, { href: "/eleve/calendrier", label: "Calendrier" },
          (s.show_progress || s.show_body_weight) && { href: "/eleve/progres", label: "Progrès" },
          s.show_tools && { href: "/eleve/outils", label: "Outils" },
          s.show_guides && { href: "/eleve/guides", label: "Guides" },
          s.show_messages && { href: "/eleve/messages", label: "Coach", count: unread },
          s.show_checkin && { href: "/eleve/forme", label: "Forme" },
          { href: "/eleve/profil", label: "Profil" },
        ]} />
      {live && programs.map((p) => <Place key={`${p.id}${p.placed_at}`} program={p.id} title={p.title} now={now} spots={spots(p, now)} ask={mustAsk(p, now)} />)}
      {goal && (
        <Link href={`/eleve/competition/${goal.id}`} className="card flex items-center justify-between gap-4">
          <span className="min-w-0"><span className="block text-sm text-mute">Prochaine compétition</span><span className="block font-semibold">{goal.title}</span>
            <span className="block text-sm text-mute">{[eventDates(goal), goal.location].filter(Boolean).join(" · ")}</span></span>
          <span className="shrink-0 text-2xl font-extrabold text-accent-ink">{countdown(goal, now)}</span>
        </Link>
      )}
      {next && (
        <section className="space-y-2">
          <h2>Prochaine séance</h2>
          <Link href={`/eleve/seance/${next.workout.id}`} className="card flex items-center justify-between gap-3">
            <span className="font-medium">{next.workout.title}</span>
            <span className="text-sm text-mute">{weekday(next.date)} {formatDate(next.date)}</span>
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
      {records.length > 0 && <Link href="/eleve/progres" aria-label="Mes records" className="block"><AthleteCard name={profile.full_name} nickname={details.data?.nickname} weightClass={await getWeightClass(profile.id)} best={best} /></Link>}
      {numbers.sessions > 0 && <Tiles items={[[String(numbers.sessions), numbers.sessions > 1 ? "séances faites" : "séance faite"], [String(numbers.streak), numbers.streak > 1 ? "semaines d'affilée" : "semaine d'affilée"], [`${num(Math.round(numbers.tonnes * 10) / 10)} t`, "soulevées"]]} />}
      {s.contact_url && <a className="btn-2 w-full" href={s.contact_url} target="_blank" rel="noreferrer">Contacter mon coach</a>}
    </>
  );
}
