import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MatchSheet } from "@/components/match-sheet";
import { isUuid } from "@/lib/actions-util";
import { getAttempts, getRecords } from "@/lib/athlete";
import { today } from "@/lib/dates";
import { type Event, countdown, eventDates } from "@/lib/events";
import { maxes } from "@/lib/lifts";
import { getSettings, requireStudent } from "@/lib/session";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "Feuille de match" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [profile, s] = await Promise.all([requireStudent(), getSettings()]);
  if (!isUuid(id)) notFound();
  const { data, error } = await (await db()).from("events").select("*").eq("id", id).eq("student_id", profile.id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) notFound();
  const e = data as Event, [attempts, records] = await Promise.all([getAttempts([id]), getRecords(profile.id)]);
  return (
    <>
      <div><Link href="/eleve/calendrier" className="text-sm text-mute">← Calendrier</Link>
        <div className="mt-2 flex items-start justify-between gap-4"><h1>{e.title}</h1><span className="shrink-0 text-2xl font-extrabold text-accent-ink">{countdown(e, today(s.timezone))}</span></div>
        <p className="mt-1 text-mute">{[eventDates(e), e.location].filter(Boolean).join(" · ")}</p></div>
      {e.notes && <section className="card"><h2 className="mb-2">Consignes du coach</h2><p className="whitespace-pre-line">{e.notes}</p></section>}
      <section className="card"><h2 className="mb-4">Feuille de match</h2><MatchSheet key={id} event={id} attempts={attempts} best={maxes(records)} /></section>
      {s.show_guides && <Link href="/eleve/guides" className="btn-2 w-full">Relire les guides</Link>}
    </>
  );
}
