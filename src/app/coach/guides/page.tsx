import type { Metadata } from "next";
import { ActionForm, Area, Field } from "@/components/form";
import { Empty } from "@/components/ui";
import { requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Guide } from "@/lib/types";
import { deleteGuide, saveGuide } from "../actions";

export const metadata: Metadata = { title: "Guides" };
const Fields = ({ g, next }: { g?: Guide; next?: number }) => (
  <>
    <Field label="Titre" name="title" defaultValue={g?.title} maxLength={120} required />
    <div className="grid grid-cols-[1fr_6rem] gap-3"><Field label="Rubrique" name="category" list="rubriques" defaultValue={g?.category} maxLength={60} /><Field label="Ordre" name="position" type="number" min={1} max={999} defaultValue={g?.position ?? next} /></div>
    <Area label="Texte" name="body" rows={10} maxLength={20000} defaultValue={g?.body} hint="« ## » au début d'une ligne fait un titre, « - » fait une liste. Les liens deviennent cliquables." />
    <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="published" defaultChecked={g?.published ?? true} className="size-5 accent-accent" />Visible par mes élèves</label>
  </>
);
export default async function Page() {
  await requireCoach();
  const { data, error } = await (await db()).from("guides").select("*").order("position").order("title");
  if (error) throw new Error(error.message);
  const list = data as Guide[];
  return (
    <>
      <div><h1>Guides</h1><p className="text-mute">Tes conseils, lisibles par tous tes élèves dans leur application.</p></div>
      <datalist id="rubriques">{[...new Set(list.map((g) => g.category))].filter(Boolean).map((c) => <option key={c} value={c} />)}</datalist>
      <details className="card"><summary className="font-semibold">Écrire un guide</summary><div className="mt-4"><ActionForm action={saveGuide.bind(null, null)} submit="Ajouter le guide" reset><Fields next={list.length + 1} /></ActionForm></div></details>
      {!list.length ? <Empty>Aucun guide pour le moment.</Empty> : <div className="list">{list.map((g) => (
        <details key={g.id} className="px-4 py-3"><summary><span className="font-medium">{g.title}</span><span className="ml-2 text-sm text-mute">{[g.category, !g.published && "masqué"].filter(Boolean).join(" · ")}</span></summary>
          <div className="mt-4 space-y-4"><ActionForm action={saveGuide.bind(null, g.id)}><Fields g={g} /></ActionForm><ActionForm action={deleteGuide.bind(null, g.id)} submit="Supprimer" danger confirm={`Supprimer « ${g.title} » ?`} /></div></details>))}</div>}
    </>
  );
}
