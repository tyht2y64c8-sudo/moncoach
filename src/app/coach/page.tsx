import Link from "next/link";
import { Empty } from "@/components/ui";
import { FEELINGS, addDays, formatDate, mondayOf, today } from "@/lib/dates";
import { type Event, KINDS, countdown, eventDates } from "@/lib/events";
import { LIGHT_TREE, schedule } from "@/lib/program";
import { getSettings, requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Profile, Program } from "@/lib/types";

export default async function Page() {
  await requireCoach();
  const s = await getSettings(), supabase = await db();
  const now = today(s.timezone), monday = mondayOf(now), sunday = addDays(monday, 6);
  const [students, programs, logs, events] = await Promise.all([
    supabase.from("profiles").select("id, full_name").eq("role", "eleve").eq("active", true).order("full_name"),
    supabase.from("programs").select(LIGHT_TREE).not("student_id", "is", null).eq("archived", false),
    supabase.from("workout_logs").select("id, student_id, workout_title, performed_on, feeling, comment, profiles(full_name)").not("finished_at", "is", null)
      .order("finished_at", { ascending: false }).limit(12),
    supabase.from("events").select("*, profiles!inner(full_name, active)").eq("profiles.active", true).or(`starts_on.gte.${now},ends_on.gte.${now}`).order("starts_on").limit(8),
  ]);
  const bad = students.error ?? programs.error ?? logs.error ?? events.error;
  if (bad) throw new Error(bad.message);
  const rows = (students.data as Pick<Profile, "id" | "full_name">[]).map((p) => {
    const mine = (programs.data as unknown as Program[]).filter((x) => x.student_id === p.id);
    const all = mine.flatMap((x) => schedule(x, now));
    const week = all.filter((x) => x.date >= monday && x.date <= sunday);
    const end = all.reduce((m, x) => (x.date > m ? x.date : m), "");
    return {
      ...p, planned: week.length, done: week.filter((x) => x.status === "faite").length, missed: week.filter((x) => x.status === "manquee").length,
      alert: !all.length ? "Aucun programme" : end < now ? "Programme terminé" : end <= addDays(now, 7) ? `Se termine le ${formatDate(end)}` : "",
    };
  });
  return (
    <>
      <h1>Suivi de la semaine</h1>
      {!rows.length ? <Empty>Commence par inviter un élève.<br /><Link href="/coach/eleves" className="btn mt-4">Inviter un élève</Link></Empty> : (
        <ul className="list">
          {rows.map((r) => (
            <li key={r.id}><Link href={`/coach/eleves/${r.id}`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 px-4 py-3">
              <span className="font-medium">{r.full_name}</span>
              <span className="flex flex-wrap gap-x-4 text-sm">
                {r.alert && <span className="text-accent-ink">{r.alert}</span>}
                {r.missed > 0 && <span className="text-bad">✕ {r.missed} manquée{r.missed > 1 && "s"}</span>}
                {r.planned > 0 && <span className="tabular-nums text-mute">{r.done} / {r.planned} faites</span>}
              </span>
            </Link></li>
          ))}
        </ul>
      )}
      {events.data!.length > 0 && <section className="space-y-3">
        <h2>Compétitions et dates à venir</h2>
        <ul className="list">
          {(events.data as unknown as (Event & { profiles: { full_name: string } })[]).map((e) => (
            <li key={e.id}><Link href={`/coach/eleves/${e.student_id}`} className="flex min-h-14 items-center justify-between gap-4 px-4 py-3">
              <span className="min-w-0"><span className="block"><strong>{e.profiles.full_name}</strong> · {e.title}</span>
                <span className="block text-sm text-mute">{[KINDS[e.kind], eventDates(e), e.location].filter(Boolean).join(" · ")}</span></span>
              <span className="shrink-0 font-bold text-accent-ink">{countdown(e, now)}</span>
            </Link></li>
          ))}
        </ul>
      </section>}
      <section className="space-y-3">
        <h2>Dernières séances</h2>
        {!logs.data!.length && <Empty>Les séances terminées par tes élèves s'afficheront ici.</Empty>}
        {logs.data!.map((l) => (
          <Link key={l.id} href={`/coach/eleves/${l.student_id}`} className="card block">
            <span className="flex flex-wrap justify-between gap-x-3"><span><strong>{(l.profiles as unknown as { full_name: string }).full_name}</strong> · {l.workout_title}</span>
              <span className="text-sm text-mute">{formatDate(l.performed_on)}{l.feeling && ` · ${FEELINGS[l.feeling - 1]}`}</span></span>
            {l.comment && <span className="mt-2 block whitespace-pre-line">« {l.comment} »</span>}
          </Link>
        ))}
      </section>
    </>
  );
}
