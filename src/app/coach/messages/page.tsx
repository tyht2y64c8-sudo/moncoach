import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/form";
import { Empty } from "@/components/ui";
import { requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import { broadcast } from "../actions";

export const metadata: Metadata = { title: "Messages" };
type Row = { id: string; full_name: string; messages: { body: string; from_coach: boolean; created_at: string; read_at: string | null }[] };
export default async function Page() {
  await requireCoach();
  const supabase = await db();
  const [{ data, error }, unread] = await Promise.all([
    supabase.from("profiles").select("id, full_name, messages(body, from_coach, created_at, read_at)").eq("role", "eleve").eq("active", true).order("full_name")
      .order("created_at", { referencedTable: "messages", ascending: false }).limit(1, { referencedTable: "messages" }),
    supabase.from("messages").select("student_id").eq("from_coach", false).is("read_at", null),
  ]);
  if (error || unread.error) throw new Error((error ?? unread.error)!.message);
  const count = (id: string) => unread.data!.filter((m) => m.student_id === id).length;
  const rows = (data as unknown as Row[]).sort((a, b) => (b.messages[0]?.created_at ?? "").localeCompare(a.messages[0]?.created_at ?? ""));
  return (
    <>
      <h1>Messages</h1>
      {!rows.length ? <Empty>Invite un élève pour lui écrire.</Empty> : <>
        <details className="card"><summary className="font-semibold">Écrire à tous mes élèves</summary><div className="mt-4"><ActionForm action={broadcast} submit="Envoyer à tous" reset confirm="Envoyer ce message à tous tes élèves actifs ?">
          <textarea name="body" className="field" rows={3} maxLength={4000} required aria-label="Message à tous" /><p className="text-sm text-mute">Chaque élève le reçoit dans sa conversation. Aucun ne voit les autres.</p></ActionForm></div></details>
        <ul className="list">{rows.map((r) => {
          const m = r.messages[0], n = count(r.id);
          return <li key={r.id}><Link href={`/coach/messages/${r.id}`} className="flex min-h-14 items-center justify-between gap-4 px-4 py-3">
            <span className="min-w-0"><span className="block font-medium">{r.full_name}</span><span className="block truncate text-sm text-mute">{m ? `${m.from_coach ? "Toi : " : ""}${m.body}` : "Aucun message"}</span></span>
            {n > 0 && <span className="shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-sm font-bold text-on-accent">{n}<span className="sr-only"> non lu{n > 1 && "s"}</span></span>}</Link></li>;
        })}</ul></>}
    </>
  );
}
