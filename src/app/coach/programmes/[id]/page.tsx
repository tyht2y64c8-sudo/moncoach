import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Field } from "@/components/form";
import { isUuid } from "@/lib/actions-util";
import { getRecords } from "@/lib/athlete";
import { today } from "@/lib/dates";
import { maxes } from "@/lib/lifts";
import { TREE } from "@/lib/program";
import { getSettings, requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Exercise, Profile, Program } from "@/lib/types";
import { archiveProgram, assignProgram, copyProgram, deleteProgram } from "../../actions";
import { Editor } from "./editor";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireCoach();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await db();
  const [program, exercises, students, s] = await Promise.all([
    supabase.from("programs").select(TREE).eq("id", id).maybeSingle(),
    supabase.from("exercises").select("*").order("muscle").order("name"),
    supabase.from("profiles").select("id, full_name").eq("role", "eleve").eq("active", true).order("full_name"),
    getSettings(),
  ]);
  const bad = program.error ?? exercises.error ?? students.error;
  if (bad) throw new Error(bad.message);
  if (!program.data) notFound();
  const p = program.data as unknown as Program;
  const owner = p.student_id ? (await supabase.from("profiles").select("full_name").eq("id", p.student_id).single()).data?.full_name : null;
  return (
    <>
      <div><Link href={owner ? `/coach/eleves/${p.student_id}?d=programme` : "/coach/programmes"} className="text-sm text-mute">← {owner ?? "Programmes"}</Link>
        <p className="mt-2 text-sm text-mute">{owner ? `Programme personnel de ${owner}` : "Modèle : le modifier ne change pas les programmes déjà assignés."}{p.archived && " · Archivé"}</p></div>
      <Editor key={p.id} program={p} library={exercises.data as Exercise[]} settings={s} best={p.student_id ? maxes(await getRecords(p.student_id)) : {}} />
      <div className="grid items-start gap-4 md:grid-cols-2">
        <details className="card"><summary className="font-semibold">Assigner à un élève</summary><div className="mt-4">
          <ActionForm action={assignProgram} submit="Assigner une copie">
            <input type="hidden" name="program" value={id} />
            <label className="block"><span className="label">Élève</span><select name="student" className="field">{(students.data as Profile[]).map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label>
            <Field label="Semaine de départ" name="start" type="date" defaultValue={today(s.timezone)} required hint="Le programme démarre le lundi de cette semaine." />
            <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="archive" defaultChecked className="size-5 accent-accent" />Archiver son programme en cours</label>
          </ActionForm></div></details>
        <details className="card"><summary className="font-semibold">{owner ? "En faire un modèle" : "Dupliquer"}</summary><div className="mt-4">
          <ActionForm action={copyProgram.bind(null, id)} submit="Créer la copie"><Field label="Titre de la copie" name="title" defaultValue={owner ? p.title : `${p.title} (copie)`} required /></ActionForm></div></details>
        <div className="flex flex-wrap items-start gap-3">
          <ActionForm action={archiveProgram.bind(null, id, !p.archived)} quiet submit={p.archived ? "Réactiver" : "Archiver"} />
          <ActionForm action={deleteProgram.bind(null, id)} submit="Supprimer" danger confirm="Supprimer ce programme ? L'historique des séances déjà faites est conservé." />
        </div>
      </div>
    </>
  );
}
