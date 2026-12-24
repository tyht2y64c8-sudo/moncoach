import Link from "next/link";
import { notFound } from "next/navigation";
import { Calendar } from "@/components/calendar";
import { ActionForm, Area, Field } from "@/components/form";
import { History } from "@/components/history";
import { LineChart } from "@/components/line-chart";
import { ProgramView } from "@/components/program-view";
import { ProgressCharts } from "@/components/progress";
import { Empty } from "@/components/ui";
import { isUuid } from "@/lib/actions-util";
import { today } from "@/lib/dates";
import { type Event, KINDS, calendarItems, countdown, eventDates, isPast } from "@/lib/events";
import { LIGHT_TREE, schedule } from "@/lib/program";
import { getSettings, requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Profile, Program, WorkoutLog } from "@/lib/types";
import { assignProgram, deleteEvent, deleteStudent, newLink, saveEvent, saveStudent, toggleActive } from "../../actions";

function EventFields({ e }: { e?: Event }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Type</span><select name="kind" className="field" defaultValue={e?.kind ?? "competition"}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <Field label="Titre" name="title" defaultValue={e?.title} maxLength={120} required placeholder="Championnat régional" />
        <Field label="Date" name="starts_on" type="date" defaultValue={e?.starts_on} required />
        <Field label="Dernier jour (si plusieurs jours)" name="ends_on" type="date" defaultValue={e?.ends_on ?? ""} />
      </div>
      <Field label="Lieu (facultatif)" name="location" defaultValue={e?.location} maxLength={200} />
      <Area label="Objectifs et consignes (facultatif)" name="notes" rows={3} defaultValue={e?.notes} placeholder="Barres d'ouverture, catégorie, horaires…" hint="Visible par l'élève." />
    </>
  );
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireCoach();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await db(), now = today((await getSettings()).timezone);
  const [profile, details, notes, programs, templates, logs, weights, events] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).eq("role", "eleve").maybeSingle(),
    supabase.from("student_details").select("*").eq("student_id", id).maybeSingle(),
    supabase.from("coach_notes").select("body").eq("student_id", id).maybeSingle(),
    supabase.from("programs").select(LIGHT_TREE).eq("student_id", id).order("start_date", { ascending: false }),
    supabase.from("programs").select("id, title").is("student_id", null).eq("archived", false).order("title"),
    supabase.from("workout_logs").select("*, set_logs(*)").eq("student_id", id).order("performed_on", { ascending: false }).limit(200),
    supabase.from("body_weights").select("measured_on, kg").eq("student_id", id).order("measured_on", { ascending: false }).limit(400),
    supabase.from("events").select("*").eq("student_id", id).order("starts_on"),
  ]);
  const bad = [profile, details, notes, programs, templates, logs, weights, events].find((r) => r.error)?.error;
  if (bad) throw new Error(bad.message);
  if (!profile.data) notFound();
  const p = profile.data as Profile, list = programs.data as unknown as Program[], history = logs.data as unknown as WorkoutLog[];
  const old = list.filter((x) => x.archived), dates = events.data as Event[];
  const planned = list.filter((x) => !x.archived).flatMap((x) => schedule(x, now));
  const EventRow = (e: Event) => (
    <details key={e.id} className="card"><summary className="flex items-center justify-between gap-3">
      <span className="min-w-0"><span className="block font-medium">{e.title}</span><span className="block text-sm text-mute">{[KINDS[e.kind], eventDates(e), e.location].filter(Boolean).join(" · ")}</span></span>
      <span className="shrink-0 font-bold text-accent-ink">{countdown(e, now)}</span></summary>
      <div className="mt-4 space-y-4"><ActionForm action={saveEvent.bind(null, id, e.id)}><EventFields e={e} /></ActionForm>
        <ActionForm action={deleteEvent.bind(null, id, e.id)} submit="Supprimer cette date" danger confirm={`Supprimer « ${e.title} » ?`} /></div>
    </details>
  );
  return (
    <>
      <div><Link href="/coach/eleves" className="text-sm text-mute">← Élèves</Link><h1 className="mt-2">{p.full_name}</h1>
        <p className="text-mute">{p.email}{!p.active && <span className="text-bad"> · Accès désactivé</span>}</p></div>
      <div className="grid items-start gap-6 md:grid-cols-2">
        <div className="space-y-6">
          <section className="space-y-3">
            <h2>Programme</h2>
            {list.filter((x) => !x.archived).map((x) => (
              <div key={x.id} className="space-y-3">
                <div className="flex items-center justify-between gap-3"><h3 className="font-medium">{x.title}</h3><Link className="link shrink-0" href={`/coach/programmes/${x.id}`}>Modifier</Link></div>
                <ProgramView program={x} now={now} />
              </div>
            ))}
            {!list.some((x) => !x.archived) && <Empty>Aucun programme en cours.</Empty>}
            {old.length > 0 && <details><summary className="py-1 text-sm text-mute">Programmes archivés ({old.length})</summary>
              <ul>{old.map((x) => <li key={x.id}><Link className="link inline-block py-2" href={`/coach/programmes/${x.id}`}>{x.title}</Link></li>)}</ul></details>}
            <details className="card"><summary className="font-semibold">Assigner un programme</summary>
              <div className="mt-4">{templates.data!.length ? (
                <ActionForm action={assignProgram} submit="Assigner">
                  <input type="hidden" name="student" value={id} />
                  <label className="block"><span className="label">Modèle</span><select name="program" className="field">{templates.data!.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
                  <Field label="Semaine de départ" name="start" type="date" defaultValue={now} required hint="Le programme démarre le lundi de cette semaine." />
                  <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="archive" defaultChecked className="size-5 accent-accent" />Archiver le programme en cours</label>
                </ActionForm>
              ) : <p className="text-mute">Crée d'abord un modèle dans <Link className="link" href="/coach/programmes">Programmes</Link>.</p>}</div>
            </details>
          </section>
          <section className="space-y-3">
            <h2>Calendrier</h2>
            <Calendar now={now} items={calendarItems(dates, planned)} />
            <details className="card"><summary className="font-semibold">Ajouter une compétition ou une date</summary>
              <div className="mt-4"><ActionForm action={saveEvent.bind(null, id, null)} submit="Ajouter au calendrier" reset><EventFields /></ActionForm></div></details>
            {dates.filter((e) => !isPast(e, now)).map(EventRow)}
            {dates.some((e) => isPast(e, now)) && <details><summary className="py-1 text-sm text-mute">Dates passées ({dates.filter((e) => isPast(e, now)).length})</summary>
              <div className="mt-2 space-y-3">{dates.filter((e) => isPast(e, now)).reverse().map(EventRow)}</div></details>}
          </section>
          <section className="card space-y-4">
            <h2>Fiche</h2>
            <ActionForm action={saveStudent.bind(null, id)}>
              <Field label="Nom" name="name" defaultValue={p.full_name} required />
              <Area label="Objectif" name="objective" rows={2} defaultValue={details.data?.objective} />
              <Field label="Niveau" name="level" defaultValue={details.data?.level} placeholder="Débutant, intermédiaire, avancé…" />
              {p.health_consent ? <Area label="Blessures et douleurs" name="injuries" rows={2} defaultValue={details.data?.injuries} hint="Visible par l'élève." />
                : <p className="text-sm text-mute">Blessures : {p.health_consent === null ? "l'élève n'a pas encore donné son accord." : "l'élève a refusé l'enregistrement de ses données de santé."}</p>}
              <Area label="Notes privées" name="notes" rows={5} defaultValue={notes.data?.body} hint="L'élève ne les voit pas dans l'app. Il peut toutefois en demander une copie au titre du RGPD." />
            </ActionForm>
          </section>
        </div>
        <div className="space-y-6">
          <section className="space-y-3"><h2>Séances</h2><History logs={history} /></section>
          <section className="space-y-3"><h2>Progression</h2>
            <LineChart title="Poids du corps" unit="kg" points={[...weights.data!].reverse().map((w) => ({ date: w.measured_on, value: Number(w.kg) }))} />
            <ProgressCharts logs={history} /></section>
          <section className="card space-y-4"><h2>Accès et données</h2>
            <ActionForm action={newLink.bind(null, id)} quiet submit="Créer un nouveau lien d'accès" />
            <ActionForm action={toggleActive.bind(null, id)} submit={p.active ? "Désactiver l'accès" : "Réactiver l'accès"} danger={p.active} />
            <a className="btn-2" href={`/api/export/${id}`}>Exporter ses données</a>
            <details><summary className="py-2 text-bad">Supprimer définitivement cet élève</summary>
              <div className="mt-2"><ActionForm action={deleteStudent.bind(null, id)} submit="Supprimer l'élève et ses données" danger>
                <Field label="Écris SUPPRIMER pour confirmer" name="confirm" autoComplete="off" required hint="Compte, programmes et historique seront effacés sans retour possible." />
              </ActionForm></div></details>
          </section>
        </div>
      </div>
    </>
  );
}
