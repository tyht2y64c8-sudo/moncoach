import Link from "next/link";
import { notFound } from "next/navigation";
import { Thread } from "@/components/thread";
import { isUuid } from "@/lib/actions-util";
import { getMessages } from "@/lib/athlete";
import { getSettings, requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireCoach();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [{ data }, s] = await Promise.all([(await db()).from("profiles").select("full_name").eq("id", id).eq("role", "eleve").maybeSingle(), getSettings()]);
  if (!data) notFound();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div><Link href="/coach/messages" className="text-sm text-mute">← Messages</Link><h1 className="mt-2"><Link href={`/coach/eleves/${id}`}>{data.full_name}</Link></h1></div>
      <Thread student={id} coach messages={await getMessages(id)} timezone={s.timezone} />
    </div>
  );
}
