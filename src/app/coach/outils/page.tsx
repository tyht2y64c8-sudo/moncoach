import type { Metadata } from "next";
import Link from "next/link";
import { Tools } from "@/components/tools";
import { isUuid } from "@/lib/actions-util";
import { getRecords } from "@/lib/athlete";
import { maxes } from "@/lib/lifts";
import { requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "Outils" };
export default async function Page({ searchParams }: { searchParams: Promise<{ eleve?: string }> }) {
  await requireCoach();
  const asked = (await searchParams).eleve, { data, error } = await (await db()).from("profiles").select("id, full_name").eq("role", "eleve").eq("active", true).order("full_name");
  if (error) throw new Error(error.message);
  const id = isUuid(asked) ? asked : data[0]?.id;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1>Outils</h1>
      {data.length > 0 && <nav aria-label="Élève" className="-mx-4 flex gap-2 overflow-x-auto px-4">{data.map((p) => <Link key={p.id} href={`/coach/outils?eleve=${p.id}`} aria-current={p.id === id ? "true" : undefined} className={`flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium ${p.id === id ? "bg-accent text-on-accent" : "bg-solid"}`}>{p.full_name}</Link>)}</nav>}
      <Tools key={id} best={id ? maxes(await getRecords(id)) : {}} />
    </div>
  );
}
