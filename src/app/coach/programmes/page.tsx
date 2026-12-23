import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/form";
import { Empty } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import { createProgram } from "../actions";

export const metadata: Metadata = { title: "Programmes" };
type Row = { id: string; title: string; start_date: string | null; archived: boolean; profiles: { full_name: string } | null; program_weeks: { count: number }[] };
export default async function Page() {
  await requireCoach();
  const { data, error } = await (await db()).from("programs").select("id, title, start_date, archived, profiles(full_name), program_weeks(count)").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const all = data as unknown as Row[];
  const List = ({ rows }: { rows: Row[] }) => (
    <ul className="divide-y divide-line rounded-xl bg-card">{rows.map((p) => (
      <li key={p.id}><Link href={`/coach/programmes/${p.id}`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 px-4 py-3">
        <span className="font-medium">{p.title}</span>
        <span className="text-sm text-mute">{[p.profiles?.full_name, p.start_date && `depuis le ${formatDate(p.start_date)}`, `${p.program_weeks[0]?.count ?? 0} sem.`].filter(Boolean).join(" · ")}</span>
      </Link></li>))}</ul>
  );
  const templates = all.filter((p) => !p.start_date && !p.archived), assigned = all.filter((p) => p.start_date && !p.archived), old = all.filter((p) => p.archived);
  return (
    <>
      <h1>Programmes</h1>
      <details className="card" open={!all.length}><summary className="font-semibold">Créer un programme</summary><div className="mt-4">
        <ActionForm action={createProgram} submit="Créer"><div className="grid gap-4 sm:grid-cols-[1fr_10rem]"><Field label="Titre" name="title" required placeholder="Prise de masse, 3 jours" /><Field label="Nombre de semaines" name="weeks" type="number" min={1} max={52} defaultValue={4} required /></div></ActionForm>
      </div></details>
      <section className="space-y-2"><h2>Modèles</h2>{templates.length ? <List rows={templates} /> : <Empty>Un modèle peut être assigné à plusieurs élèves.</Empty>}</section>
      {assigned.length > 0 && <section className="space-y-2"><h2>En cours chez tes élèves</h2><List rows={assigned} /></section>}
      {old.length > 0 && <details><summary className="py-2 text-mute">Archivés ({old.length})</summary><div className="mt-2"><List rows={old} /></div></details>}
    </>
  );
}
