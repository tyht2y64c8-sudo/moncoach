import Link from "next/link";
import { sendMessage } from "@/app/athlete-actions";
import { Tiles } from "@/components/athlete";
import { Finished } from "@/components/folder";
import { ActionForm } from "@/components/form";
import { Empty } from "@/components/ui";
import { Wheel } from "@/components/wheel";
import { FEELINGS, addDays, formatDate, mondayOf, today } from "@/lib/dates";
import { type Event, KINDS, countdown, eventDates } from "@/lib/events";
import { LIGHT_TREE, progress } from "@/lib/program";
import { getSettings, requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Profile, Program } from "@/lib/types";

export default async function Page() {
  await requireCoach();
  const s = await getSettings(), supabase = await db();
  const now = today(s.timezone), monday = mondayOf(now), sunday = addDays(monday, 6);
  const [students, programs, logs, events, checkins, unread, answered] = await Promise.all([
    supabase.from("profiles").select("id, full_name").eq("role", "eleve").eq("active", true).order("full_name"),
    supabase.from("programs").select(LIGHT_TREE).not("student_id", "is", null).eq("archived", false),
    supabase.from("workout_logs").select("id, student_id, workout_title, performed_on, feeling, comment, profiles(full_name)").not("finished_at", "is", null)
      .order("finished_at", { ascending: false }).limit(12),
    supabase.from("events").select("*, profiles!inner(full_name, active)").eq("profiles.active", true).or(`starts_on.gte.${now},ends_on.gte.${now}`).order("starts_on").limit(8),
    supabase.from("checkins").select("student_id, day, fatigue, joints").gte("day", addDays(now, -1)).order("day", { ascending: false }),
    supabase.from("messages").select("student_id").eq("from_coach", false).is("read_at", null),
    supabase.from("messages").select("log_id").eq("from_coach", true).not("log_id", "is", null).order("created_at", { ascending: false }).limit(200),
  ]);
  const bad = students.error ?? programs.error ?? logs.error ?? events.error ?? checkins.error ?? unread.error ?? answered.error;
  if (bad) throw new Error(bad.message);
  const rows = (students.data as Pick<Profile, "id" | "full_name">[]).map((p) => {
    const mine = (programs.data as unknown as Program[]).filter((x) => x.student_id === p.id);
    const state = progress(mine, now), { all, end } = state;
    const week = all.filter((x) => x.date >= monday && x.date <= sunday);
    return {
      ...p, state, planned: week.length, done: week.filter((x) => x.status === "faite").length, missed: week.filter((x) => x.status === "manquee").length,
      alert: !all.length ? "Aucun programme" : state.finished ? "Programme fini" : end <= addDays(now, 7) ? `Se termine le ${formatDate(end)}` : "",
    };
  });
  // Ce qui demande une action, du plus urgent au moins urgent.
  const todo = rows.flatMap((r) => {
    const form = checkins.data!.find((c) => c.student_id === r.id), news = unread.data!.filter((m) => m.student_id === r.id).length;
    const low = logs.data!.find((l) => l.student_id === r.id && l.performed_on >= addDays(now, -3) && l.feeling && l.feeling <= 2);
    const page = `/coach/eleves/${r.id}`;
    return [
      form?.joints === 3 && { n: 0, text: "Signale une douleur", href: s.show_messages ? `/coach/messages/${r.id}` : `${page}?d=forme`, bad: true },
      s.show_messages && news > 0 && { n: 1, text: `${news} message${news > 1 ? "s" : ""} non lu${news > 1 ? "s" : ""}`, href: `/coach/messages/${r.id}`, bad: false },
      form?.fatigue === 3 && { n: 2, text: "Fatigue élevée", href: `${page}?d=forme`, bad: false },
      low && { n: 3, text: `« ${low.workout_title} » : ${FEELINGS[low.feeling! - 1].toLowerCase()}`, href: `${page}?d=seances`, bad: false },
      r.missed > 1 && { n: 4, text: `${r.missed} séances manquées cette semaine`, href: `${page}?d=programme`, bad: false },
      r.alert && !r.state.finished && { n: 5, text: r.alert, href: `${page}?d=programme`, bad: false },
    ].filter((x) => !!x).map((x) => ({ ...x, id: r.id, name: r.full_name }));
  }).sort((a, b) => a.n - b.n);
  const finished = rows.filter((r) => r.state.finished);
  const done = rows.reduce((n, r) => n + r.done, 0), planned = rows.reduce((n, r) => n + r.planned, 0), replied = new Set(answered.data!.map((m) => m.log_id));
  const comps = events.data!.filter((e) => e.kind === "competition").length;
  return (
    <>
      <h1>Suivi de la semaine</h1>
      {finished.length > 0 && <section aria-label="Programmes finis" id="finis" className="scroll-mt-6 space-y-4">{finished.map((r) => <Finished key={r.id} name={r.full_name} {...r.state} href={`/coach/eleves/${r.id}?d=programme#assigner`} />)}</section>}
      <Tiles items={[[`${done} / ${planned}`, "séances cette semaine"], [String(rows.length), rows.length > 1 ? "élèves actifs" : "élève actif"], [String(comps), comps > 1 ? "compétitions à venir" : "compétition à venir"]]} />
      <Wheel
        center={todo.length + finished.length ? { href: todo.length ? "#a-traiter" : "#finis", top: "À traiter", main: String(todo.length + finished.length) } : { href: "/coach/eleves", top: "Équipe", main: "À jour ✓" }}
        items={[
          { href: "/coach/eleves", label: "Élèves" }, { href: "/coach/programmes", label: "Programmes" }, { href: "/coach/calendrier", label: "Calendrier" },
          s.show_messages && { href: "/coach/messages", label: "Messages", count: unread.data!.length },
          { href: "/coach/exercices", label: "Exercices" }, { href: "/coach/guides", label: "Guides" }, { href: "/coach/outils", label: "Outils" },
          { href: "/coach/personnalisation", label: "Mon app" },
        ]} />
      {todo.length > 0 && <section id="a-traiter" className="scroll-mt-6 space-y-3"><h2>À traiter</h2><ul className="list">{todo.map((t, i) => (
        <li key={i}><Link href={t.href} className="flex min-h-12 items-center justify-between gap-4 px-4 py-2.5"><span className="font-medium">{t.name}</span><span className={`text-right text-sm ${t.bad ? "font-semibold text-bad" : "text-accent-ink"}`}>{t.text}</span></Link></li>))}</ul></section>}
      {rows.length > 0 && <h2 className="mb-3">Élèves</h2>}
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
            <li key={e.id}><Link href={`/coach/eleves/${e.student_id}?d=calendrier`} className="flex min-h-14 items-center justify-between gap-4 px-4 py-3">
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
          <div key={l.id} className="card space-y-3">
            <Link href={`/coach/eleves/${l.student_id}?d=seances`} className="flex flex-wrap justify-between gap-x-3"><span><strong>{(l.profiles as unknown as { full_name: string }).full_name}</strong> · {l.workout_title}</span>
              <span className="text-sm text-mute">{formatDate(l.performed_on)}{l.feeling && ` · ${FEELINGS[l.feeling - 1]}`}</span></Link>
            {l.comment && <p className="whitespace-pre-line">« {l.comment} »</p>}
            {s.show_messages && (replied.has(l.id) ? <p className="text-sm text-mute">✓ Tu as répondu</p> : <details><summary className="py-1 text-sm text-accent-ink">Faire un retour</summary><div className="mt-2"><ActionForm action={sendMessage.bind(null, l.student_id, l.id)} submit="Envoyer mon retour" reset className="space-y-2"><textarea name="body" className="field" rows={2} required maxLength={4000} aria-label={`Retour sur ${l.workout_title}`} /></ActionForm></div></details>)}
          </div>
        ))}
      </section>
    </>
  );
}
