import Link from "next/link";
import { notFound } from "next/navigation";
import { AthleteCard, LiftBoard, Tiles } from "@/components/athlete";
import { Levels } from "@/components/levels";
import { Calendar } from "@/components/calendar";
import { Finished, Folder, Folders } from "@/components/folder";
import { ActionForm, Area, Field } from "@/components/form";
import { History } from "@/components/history";
import { LineChart } from "@/components/line-chart";
import { MatchSheet } from "@/components/match-sheet";
import { ProgramView } from "@/components/program-view";
import { ProgressCharts } from "@/components/progress";
import { Empty } from "@/components/ui";
import { Volume } from "@/components/volume";
import { getAttempts, getGoals, getRecords, getWeightClass } from "@/lib/athlete";
import { AUTO_WOMEN, LIFTS, LIFT_KEYS, WEIGHT_CLASSES, maxes, num, total } from "@/lib/lifts";
import { stats } from "@/lib/stats";
import { isUuid } from "@/lib/actions-util";
import { formatDate, today } from "@/lib/dates";
import { type Event, KINDS, calendarItems, countdown, eventDates, isPast } from "@/lib/events";
import { VIEW_TREE, progress, schedule } from "@/lib/program";
import { getSettings, requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Checkin, Profile, Program, WorkoutLog } from "@/lib/types";
import { assignProgram, deleteEvent, deleteStudent, newLink, resetPlace, saveEvent, saveGoals, saveStudent, toggleActive } from "../../actions";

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
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ d?: string | string[] }> }) {
  await requireCoach();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const s = await getSettings(), supabase = await db(), now = today(s.timezone);
  const [profile, details, notes, programs, templates, logs, weights, events, checkins, records, goals, unread] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).eq("role", "eleve").maybeSingle(),
    supabase.from("student_details").select("*").eq("student_id", id).maybeSingle(),
    supabase.from("coach_notes").select("body").eq("student_id", id).maybeSingle(),
    supabase.from("programs").select(VIEW_TREE).eq("student_id", id).order("start_date", { ascending: false }),
    supabase.from("programs").select("id, title").is("student_id", null).eq("archived", false).order("title"),
    supabase.from("workout_logs").select("*, set_logs(*)").eq("student_id", id).order("performed_on", { ascending: false }).limit(200),
    supabase.from("body_weights").select("measured_on, kg").eq("student_id", id).order("measured_on", { ascending: false }).limit(400),
    supabase.from("events").select("*").eq("student_id", id).order("starts_on"),
    supabase.from("checkins").select("*").eq("student_id", id).order("day", { ascending: false }).limit(14),
    getRecords(id), getGoals(id),
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("student_id", id).eq("from_coach", false).is("read_at", null),
  ]);
  const bad = [profile, details, notes, programs, templates, logs, weights, events, checkins, unread].find((r) => r.error)?.error;
  if (bad) throw new Error(bad.message);
  if (!profile.data) notFound();
  const p = profile.data as Profile, list = programs.data as unknown as Program[], history = logs.data as unknown as WorkoutLog[];
  const old = list.filter((x) => x.archived), dates = events.data as Event[];
  const best = maxes(records), numbers = stats(history, now), forms = checkins.data as Checkin[];
  const attempts = await getAttempts(dates.filter((e) => e.kind === "competition").map((e) => e.id));
  const category = await getWeightClass(id);
  const planned = list.filter((x) => !x.archived).flatMap((x) => schedule(x, now));
  const EventRow = (e: Event) => (
    <details key={e.id} className="card"><summary className="flex items-center justify-between gap-3">
      <span className="min-w-0"><span className="block font-medium">{e.title}</span><span className="block text-sm text-mute">{[KINDS[e.kind], eventDates(e), e.location].filter(Boolean).join(" · ")}</span></span>
      <span className="shrink-0 font-bold text-accent-ink">{countdown(e, now)}</span></summary>
      <div className="mt-4 space-y-4">{e.kind === "competition" && <><h3 className="font-semibold">Feuille de match</h3><MatchSheet event={e.id} attempts={attempts.filter((a) => a.event_id === e.id)} best={best} /><hr className="border-line" /></>}
        <ActionForm action={saveEvent.bind(null, id, e.id)}><EventFields e={e} /></ActionForm>
        <ActionForm action={deleteEvent.bind(null, id, e.id)} submit="Supprimer cette date" danger confirm={`Supprimer « ${e.title} » ?`} /></div>
    </details>
  );
  const state = progress(list.filter((x) => !x.archived), now), next = dates.find((e) => !isPast(e, now)), last = history.find((l) => l.finished_at);
  const root = `/coach/eleves/${id}`, plural = (n: number, w: string) => `${n} ${w}${n > 1 ? "s" : ""}`;
  // [clé, titre, résumé, alerte]
  const folders: [string, string, string, string?][] = [
    ["programme", "Programme", state.title || "Aucun en cours", state.finished ? "🏁 Fini" : undefined],
    ["seances", "Séances", last ? `Dernière : ${formatDate(last.performed_on)}` : "Aucune pour l'instant"],
    ["calendrier", "Calendrier", next ? `${next.title} · ${countdown(next, now)}` : "Aucune date à venir"],
    ["records", "Records et objectifs", total(best) ? `Total ${num(total(best))} kg` : "Aucun record"],
    ["progression", "Progression", "Volume, poids, charges"],
    ["forme", "Forme", forms[0] ? `Fatigue ${["faible", "moyenne", "élevée"][forms[0].fatigue - 1]} · ${formatDate(forms[0].day)}` : "Pas encore notée"],
    ["fiche", "Fiche et notes", details.data?.objective || "Objectif, niveau, notes privées"],
    ["acces", "Accès et données", p.active ? "Lien, export, suppression" : "Accès désactivé"],
  ];
  const views: Record<string, React.ReactNode> = {
    programme: <section className="space-y-3">
            {list.filter((x) => !x.archived).map((x) => (
              <div key={x.id} className="space-y-3">
                <div className="flex items-center justify-between gap-3"><h3 className="font-medium">{x.title}</h3><Link className="link shrink-0" href={`/coach/programmes/${x.id}`}>Modifier</Link></div>
                <ProgramView program={x} now={now} />
                <div className="card space-y-3 p-4 text-sm"><p>{!x.placed_at ? "📍 L'élève n'a pas encore indiqué où il en est." : x.placed_from ? `📍 Calé par l'élève à partir du ${formatDate(x.placed_from)}${x.shift_days ? ` (${x.shift_days > 0 ? "+" : ""}${x.shift_days} j par rapport à tes dates)` : ", sans décalage"}.` : "📍 Tes dates sont appliquées."}</p>
                  {x.placed_at && <div className="grid gap-2 sm:grid-cols-2"><ActionForm action={resetPlace.bind(null, x.id, true)} submit="Lui redemander" />{x.shift_days !== 0 && <ActionForm action={resetPlace.bind(null, x.id, false)} submit="Remettre mes dates" />}</div>}</div>
              </div>
            ))}
            {!list.some((x) => !x.archived) && <Empty>Aucun programme en cours.</Empty>}
            {old.length > 0 && <details><summary className="py-1 text-sm text-mute">Programmes archivés ({old.length})</summary>
              <ul>{old.map((x) => <li key={x.id}><Link className="link inline-block py-2" href={`/coach/programmes/${x.id}`}>{x.title}</Link></li>)}</ul></details>}
            <details id="assigner" open={state.finished} className="card scroll-mt-20"><summary className="font-semibold">Assigner un programme</summary>
              <div className="mt-4">{templates.data!.length ? (
                <ActionForm action={assignProgram} submit="Assigner">
                  <input type="hidden" name="student" value={id} />
                  <label className="block"><span className="label">Modèle</span><select name="program" className="field">{templates.data!.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
                  <Field label="Semaine de départ" name="start" type="date" defaultValue={now} required hint="Le programme démarre le lundi de cette semaine." />
                  <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="archive" defaultChecked className="size-5 accent-accent" />Archiver le programme en cours</label>
                </ActionForm>
              ) : <p className="text-mute">Crée d'abord un modèle dans <Link className="link" href="/coach/programmes">Programmes</Link>.</p>}</div>
            </details>
          </section>,
    seances: <section className="space-y-3">
            {numbers.sessions > 0 && <Tiles items={[[String(numbers.sessions), "terminées"], [String(numbers.streak), "sem. d'affilée"], [`${num(Math.round(numbers.tonnes * 10) / 10)} t`, "soulevées"]]} />}
            <History logs={history} reply={s.show_messages ? id : undefined} /></section>,
    calendrier: <section className="space-y-3">
            <Calendar now={now} items={calendarItems(dates, planned)} />
            <details className="card"><summary className="font-semibold">Ajouter une compétition ou une date</summary>
              <div className="mt-4"><ActionForm action={saveEvent.bind(null, id, null)} submit="Ajouter au calendrier" reset><EventFields /></ActionForm></div></details>
            {dates.filter((e) => !isPast(e, now)).map(EventRow)}
            {dates.some((e) => isPast(e, now)) && <details><summary className="py-1 text-sm text-mute">Dates passées ({dates.filter((e) => isPast(e, now)).length})</summary>
              <div className="mt-2 space-y-3">{dates.filter((e) => isPast(e, now)).reverse().map(EventRow)}</div></details>}
          </section>,
    records: <section className="space-y-3">
            <AthleteCard name={p.full_name} nickname={details.data?.nickname} weightClass={category} best={best} />
            <Levels best={best} weightClass={category} coach />
            <LiftBoard student={id} records={records} goals={goals} />
            <details className="card"><summary className="font-semibold">Fixer ses objectifs</summary><div className="mt-4"><ActionForm action={saveGoals.bind(null, id)} submit="Enregistrer les objectifs">
              <div className="grid grid-cols-2 gap-3">{LIFT_KEYS.map((l) => <Field key={l} label={`${LIFTS[l]} (kg)`} name={l} inputMode="decimal" defaultValue={((g) => (g ? num(Number(g.kg)) : ""))(goals.find((x) => x.lift === l))} />)}</div></ActionForm></div></details></section>,
    progression: <section className="space-y-3">
            <Volume weeks={numbers.weeks} />
            <LineChart title="Poids du corps" unit="kg" points={[...weights.data!].reverse().map((w) => ({ date: w.measured_on, value: Number(w.kg) }))} />
            <ProgressCharts logs={history} /></section>,
    forme: forms.length ? <section className="space-y-3"><ul className="list">{forms.map((c) => (
            <li key={c.day} className="flex flex-wrap items-center justify-between gap-x-4 px-4 py-2 text-sm"><span className="font-medium">{formatDate(c.day)}</span>
              <span className="text-mute">Fatigue {["faible", "moyenne", "élevée"][c.fatigue - 1]} · Sommeil {["mauvais", "moyen", "bon"][c.sleep - 1]} · <span className={c.joints === 3 ? "text-bad" : ""}>Articulations : {["rien", "gêne", "douleur"][c.joints - 1]}</span></span></li>))}</ul></section> : <Empty>Il n'a pas encore noté sa forme.</Empty>,
    fiche: <section className="card space-y-4">
            <ActionForm action={saveStudent.bind(null, id)}>
              <Field label="Nom" name="name" defaultValue={p.full_name} required />
              <div className="grid grid-cols-2 gap-3"><Field label="Surnom (facultatif)" name="nickname" defaultValue={details.data?.nickname} maxLength={60} />
                <label className="block"><span className="label">Catégorie</span><select name="weight_class" className="field" defaultValue={details.data?.weight_class ?? ""}><option value="">Auto · homme</option><option value={AUTO_WOMEN}>Auto · femme</option>{Object.entries(WEIGHT_CLASSES).map(([g, l]) => <optgroup key={g} label={g}>{l.map((c) => <option key={c}>{c}</option>)}</optgroup>)}</select><span className="mt-1 block text-sm text-mute">{category ? `Actuelle : ${category}` : "Auto : suit son dernier poids noté"}</span></label></div>
              <Area label="Objectif" name="objective" rows={2} defaultValue={details.data?.objective} />
              <Field label="Niveau" name="level" defaultValue={details.data?.level} placeholder="Débutant, intermédiaire, avancé…" />
              {p.health_consent ? <Area label="Blessures et douleurs" name="injuries" rows={2} defaultValue={details.data?.injuries} hint="Visible par l'élève." />
                : <p className="text-sm text-mute">Blessures : {p.health_consent === null ? "l'élève n'a pas encore donné son accord." : "l'élève a refusé l'enregistrement de ses données de santé."}</p>}
              <Area label="Notes privées" name="notes" rows={5} defaultValue={notes.data?.body} hint="L'élève ne les voit pas dans l'app. Il peut toutefois en demander une copie au titre du RGPD." />
            </ActionForm>
          </section>,
    acces: <section className="card space-y-4">
            <ActionForm action={newLink.bind(null, id)} quiet submit="Créer un nouveau lien d'accès" />
            <ActionForm action={toggleActive.bind(null, id)} submit={p.active ? "Désactiver l'accès" : "Réactiver l'accès"} danger={p.active} />
            <a className="btn-2" href={`/api/export/${id}`}>Exporter ses données</a>
            <details><summary className="py-2 text-bad">Supprimer définitivement cet élève</summary>
              <div className="mt-2"><ActionForm action={deleteStudent.bind(null, id)} submit="Supprimer l'élève et ses données" danger>
                <Field label="Écris SUPPRIMER pour confirmer" name="confirm" autoComplete="off" required hint="Compte, programmes et historique seront effacés sans retour possible." />
              </ActionForm></div></details>
          </section>,
  };
  const { d } = await searchParams, current = folders.find(([k]) => k === d);
  if (current) return (
    <>
      <div><Link href={root} className="text-sm text-mute">← Dossier de {p.full_name}</Link><h1 className="mt-2">{current[1]}</h1></div>
      <nav aria-label="Autres dossiers" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2">{folders.map(([k, v]) => <Link key={k} href={`${root}?d=${k}`} aria-current={k === d ? "page" : undefined} className={`flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium ${k === d ? "bg-accent text-on-accent" : "bg-solid"}`}>{v}</Link>)}</nav>
      {current[0] === "programme" && state.finished && <Finished name={p.full_name} {...state} href="#assigner" />}
      <div key={current[0]} className="max-w-3xl">{views[current[0]]}</div>
    </>
  );
  return (
    <>
      <div><Link href="/coach/eleves" className="text-sm text-mute">← Élèves</Link><h1 className="mt-2">{p.full_name}</h1>
        <p className="text-mute">{p.email}{!p.active && <span className="text-bad"> · Accès désactivé</span>}</p>
        <div className="mt-4"><Link href={`${root}/apercu`} className="btn-2">Voir son écran</Link></div></div>
      {state.finished && p.active && <Finished name={p.full_name} {...state} href={`${root}?d=programme#assigner`} />}
      <Folders>
        {folders.map(([k, title, info, alert]) => <Folder key={k} href={`${root}?d=${k}`} name={k} title={title} info={info} alert={alert} />)}
        {s.show_messages && <Folder href={`/coach/messages/${id}`} name="messages" title="Messages" info={unread.count ? undefined : "Votre conversation"} alert={unread.count ? plural(unread.count, "non lu") : undefined} />}
      </Folders>
    </>
  );
}
