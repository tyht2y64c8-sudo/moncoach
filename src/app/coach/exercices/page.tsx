import type { Metadata } from "next";
import { ActionForm, Area, Field } from "@/components/form";
import { Empty } from "@/components/ui";
import { requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Exercise } from "@/lib/types";
import { addBaseExercises, deleteExercise, saveExercise } from "../actions";

export const metadata: Metadata = { title: "Exercices" };
function Fields({ e }: { e?: Exercise }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Nom" name="name" defaultValue={e?.name} required /><Field label="Muscle" name="muscle" list="muscles" defaultValue={e?.muscle} /></div>
      <Area label="Consignes" name="instructions" defaultValue={e?.instructions} />
      <Field label="Lien vidéo" name="video_url" type="url" placeholder="https://" defaultValue={e?.video_url} />
    </>
  );
}
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireCoach();
  const q = String((await searchParams).q ?? "").trim();
  const { data, error } = await (await db()).from("exercises").select("*").order("muscle").order("name");
  if (error) throw new Error(error.message);
  const all = data as Exercise[];
  const plain = (v: string) => v.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const list = all.filter((e) => plain(`${e.name} ${e.muscle}`).includes(plain(q)));
  const muscles = [...new Set(list.map((e) => e.muscle))];
  return (
    <>
      <h1>Exercices</h1>
      <datalist id="muscles">{[...new Set(all.map((e) => e.muscle))].filter(Boolean).map((m) => <option key={m} value={m} />)}</datalist>
      <details className="card"><summary className="font-semibold">Ajouter un exercice</summary><div className="mt-4"><ActionForm action={saveExercise.bind(null, null)} submit="Ajouter" reset><Fields /></ActionForm></div></details>
      {!all.length ? <Empty><p className="mb-4">Ta bibliothèque est vide. Démarre avec 25 exercices de musculation, tous modifiables.</p><ActionForm action={addBaseExercises} submit="Ajouter les 25 exercices" /></Empty> : (
        <form role="search" className="flex gap-2"><input className="field" type="search" name="q" defaultValue={q} placeholder="Nom ou muscle" aria-label="Rechercher un exercice" /><button className="btn-2">Rechercher</button></form>
      )}
      {all.length > 0 && !list.length && <Empty>Aucun exercice ne correspond à « {q} ».</Empty>}
      {muscles.map((m) => (
        <section key={m} className="space-y-2"><h2>{m || "Sans muscle"}</h2>
          <div className="divide-y divide-line rounded-xl bg-card">
            {list.filter((e) => e.muscle === m).map((e) => (
              <details key={e.id} className="px-4 py-3"><summary className="font-medium">{e.name}</summary>
                <div className="mt-4 space-y-4"><ActionForm action={saveExercise.bind(null, e.id)}><Fields e={e} /></ActionForm>
                  <ActionForm action={deleteExercise.bind(null, e.id)} submit="Supprimer" danger confirm={`Supprimer « ${e.name} » ?`} /></div>
              </details>
            ))}
          </div></section>
      ))}
    </>
  );
}
