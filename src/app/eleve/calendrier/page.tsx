import type { Metadata } from "next";
import Link from "next/link";
import { Calendar } from "@/components/calendar";
import { today } from "@/lib/dates";
import { type Event, calendarItems, countdown, eventDates, isPast } from "@/lib/events";
import { LIGHT_TREE, schedule } from "@/lib/program";
import { getSettings, requireStudent } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Program } from "@/lib/types";

export const metadata: Metadata = { title: "Mon calendrier" };
export default async function Page() {
  const [profile, s] = await Promise.all([requireStudent(), getSettings()]);
  const supabase = await db(), now = today(s.timezone);
  const [events, programs] = await Promise.all([
    supabase.from("events").select("*").eq("student_id", profile.id).order("starts_on"),
    supabase.from("programs").select(LIGHT_TREE).eq("student_id", profile.id).eq("archived", false),
  ]);
  if (events.error || programs.error) throw new Error((events.error ?? programs.error)!.message);
  const list = events.data as Event[], next = list.filter((e) => !isPast(e, now));
  return (
    <>
      <h1>Mon calendrier</h1>
      <Calendar now={now} items={calendarItems(list, (programs.data as unknown as Program[]).flatMap((p) => schedule(p, now)), true)} />
      {next.length > 0 && <section className="space-y-3"><h2>À venir</h2>
        {next.map((e) => (
          <div key={e.id} className="card flex items-start justify-between gap-4">
            <div className="min-w-0"><p className="font-semibold">{e.title}</p><p className="text-sm text-mute">{[eventDates(e), e.location].filter(Boolean).join(" · ")}</p>
              {e.notes && <p className="mt-2 whitespace-pre-line text-sm">{e.notes}</p>}
              {e.kind === "competition" && <Link className="link mt-3 inline-block" href={`/eleve/competition/${e.id}`}>Feuille de match</Link>}</div>
            <span className="shrink-0 text-xl font-extrabold text-accent-ink">{countdown(e, now)}</span>
          </div>
        ))}</section>}
    </>
  );
}
