import Link from "next/link";
import { notFound } from "next/navigation";
import { StudentHome } from "@/components/student-home";
import { isUuid } from "@/lib/actions-util";
import { requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Profile } from "@/lib/types";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireCoach();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { data } = await (await db()).from("profiles").select("*").eq("id", id).eq("role", "eleve").maybeSingle();
  if (!data) notFound();
  return (
    <>
      <div><Link href={`/coach/eleves/${id}`} className="text-sm text-mute">← {data.full_name}</Link><h1 className="mt-2">Aperçu</h1><p className="text-mute">L&apos;accueil de ton élève en ce moment. Les boutons sont inactifs ici.</p></div>
      <div inert className="mx-auto max-w-sm space-y-6 rounded-[2.5rem] border-8 border-solid bg-bg p-5 [&_h1]:text-2xl"><StudentHome profile={data as Profile} /></div>
    </>
  );
}
