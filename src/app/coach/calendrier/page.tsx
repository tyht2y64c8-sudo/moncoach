import type { Metadata } from "next";
import { Calendar } from "@/components/calendar";
import { today } from "@/lib/dates";
import { type Event, type CalendarItem } from "@/lib/events";
import { LIGHT_TREE, schedule } from "@/lib/program";
import { getSettings, requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Program } from "@/lib/types";

export const metadata: Metadata = { title: "Calendrier d'équipe" };
export default async function Page() {
  await requireCoach();
  const now = today((await getSettings()).timezone), supabase = await db();
  const [students, programs, events] = await Promise.all([
    supabase.from("profiles").select("id, full_name").eq("role", "eleve").eq("active", true),
    supabase.from("programs").select(LIGHT_TREE).not("student_id", "is", null).eq("archived", false),
    supabase.from("events").select("*"),
  ]);
  const bad = students.error ?? programs.error ?? events.error;
  if (bad) throw new Error(bad.message);
  const name = new Map(students.data!.map((p) => [p.id, p.full_name as string]));
  const items: CalendarItem[] = [
    ...(events.data as Event[]).filter((e) => name.has(e.student_id)).map((e) => ({ date: e.starts_on, end: e.ends_on ?? undefined, kind: e.kind, title: `${name.get(e.student_id)} · ${e.title}`, sub: e.location, href: `/coach/eleves/${e.student_id}?d=calendrier` })),
    ...(programs.data as unknown as Program[]).filter((p) => name.has(p.student_id!)).flatMap((p) => schedule(p, now)).map((x) => ({ date: x.date, kind: "seance" as const, title: `${name.get(x.program.student_id!)} · ${x.workout.title}`, status: x.status, href: `/coach/eleves/${x.program.student_id}?d=programme` })),
  ];
  return <div className="mx-auto max-w-2xl space-y-6"><h1>Calendrier d&apos;équipe</h1><Calendar now={now} items={items} /></div>;
}
