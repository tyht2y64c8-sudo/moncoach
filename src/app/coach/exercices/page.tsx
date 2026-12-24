import type { Metadata } from "next";
import { ActionForm, Area, Field } from "@/components/form";
import { Empty } from "@/components/ui";
import { LIFTS } from "@/lib/lifts";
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
      <label className="block"><span className="label">Mouvement de compétition</span><select name="lift" className="field" defaultValue={e?.lift ?? ""}><option value="">Aucun</option>{Object.entries(LIFTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><span className="mt-1 block text-sm text-mute">Permet d'écrire « 80 % » dans Charge : l'élève voit ses kilos.</span></label>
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
          <div className="list">
            {list.filter((e) => e.muscle === m).map((e) => (
              <details key={e.id} className="px-4 py-3"><summary><span className="font-medium">{e.name}</span>{(e.lift || !e.instructions) && <span className="ml-2 text-sm text-mute">{e.lift ? `% du max ${LIFTS[e.lift].toLowerCase()}` : "sans consigne"}</span>}</summary>
                <div className="mt-4 space-y-4"><ActionForm action={saveExercise.bind(null, e.id)}><Fields e={e} /></ActionForm>
                  <ActionForm action={deleteExercise.bind(null, e.id)} submit="Supprimer" danger confirm={`Supprimer « ${e.name} » ?`} /></div>
              </details>
            ))}
          </div></section>
      ))}
    </>
  );
}
