import type { Metadata } from "next";
import { Place } from "@/components/place";
import { ProgramView } from "@/components/program-view";
import { Empty } from "@/components/ui";
import { today } from "@/lib/dates";
import { VIEW_TREE, spots } from "@/lib/program";
import { getSettings, requireStudent } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Program } from "@/lib/types";

export const metadata: Metadata = { title: "Mon programme" };
export default async function Page() {
  const [profile, s] = await Promise.all([requireStudent(), getSettings()]);
  const { data, error } = await (await db()).from("programs").select(VIEW_TREE).eq("student_id", profile.id).order("start_date", { ascending: false });
  if (error) throw new Error(error.message);
  const programs = data as unknown as Program[], now = today(s.timezone);
  const active = programs.filter((p) => !p.archived), old = programs.filter((p) => p.archived);
  return (
    <>
      {!active.length && <><h1>Programme</h1><Empty>Aucun programme en cours pour le moment.</Empty></>}
      {active.map((p) => (
        <section key={p.id} className="space-y-4">
          <h1>{p.title}</h1>
          {p.description && <p className="whitespace-pre-line text-mute">{p.description}</p>}
          <ProgramView program={p} now={now} link />
          <Place key={`${p.id}${p.placed_at}`} program={p.id} title={p.title} now={now} spots={spots(p, now)} />
        </section>
      ))}
      {old.length > 0 && (
        <details><summary className="py-2 text-mute">Anciens programmes ({old.length})</summary>
          <div className="mt-3 space-y-6">{old.map((p) => <section key={p.id} className="space-y-3"><h2>{p.title}</h2><ProgramView program={p} now={now} link /></section>)}</div>
        </details>
      )}
    </>
  );
}
