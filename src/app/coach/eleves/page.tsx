import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/form";
import { Empty } from "@/components/ui";
import { requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import { inviteStudent } from "../actions";

export const metadata: Metadata = { title: "Élèves" };
export default async function Page() {
  await requireCoach();
  const { data, error } = await (await db()).from("profiles").select("id, full_name, email, active").eq("role", "eleve").order("active", { ascending: false }).order("full_name");
  if (error) throw new Error(error.message);
  return (
    <>
      <h1>Élèves</h1>
      <details className="card" open={!data.length}>
        <summary className="font-semibold">Inviter un élève</summary>
        <div className="mt-4"><ActionForm action={inviteStudent} submit="Créer son accès" reset>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Nom" name="name" required /><Field label="Email" name="email" type="email" required /></div>
          <Field label="Objectif (facultatif)" name="objective" />
        </ActionForm></div>
      </details>
      {!data.length ? <Empty>Tes élèves apparaîtront ici.</Empty> : (
        <ul className="divide-y divide-line rounded-xl bg-card">
          {data.map((p) => (
            <li key={p.id}><Link href={`/coach/eleves/${p.id}`} className="flex min-h-14 items-center justify-between gap-4 px-4 py-3">
              <span className="min-w-0"><span className="block font-medium">{p.full_name}</span><span className="block truncate text-sm text-mute">{p.email}</span></span>
              {!p.active && <span className="shrink-0 text-sm text-bad">Accès désactivé</span>}
            </Link></li>
          ))}
        </ul>
      )}
    </>
  );
}
