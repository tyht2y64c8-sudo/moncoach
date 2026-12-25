import type { Metadata } from "next";
import Link from "next/link";
import { LEVELS, level } from "@/lib/levels";
import { Folder, Folders } from "@/components/folder";
import { InviteForm } from "@/components/invite";
import { Empty } from "@/components/ui";
import { addDays, mondayOf, today } from "@/lib/dates";
import { LIFTS, LIFT_KEYS, type LiftRecord, maxes, weightClass, num, total } from "@/lib/lifts";
import { LIGHT_TREE, progress } from "@/lib/program";
import { getSettings, requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Program } from "@/lib/types";

export const metadata: Metadata = { title: "Élèves" };
export default async function Page() {
  await requireCoach();
  const supabase = await db();
  const [{ data, error }, { data: templates, error: e2 }, settings, { data: records, error: e3 }, { data: programs, error: e4 }, { data: classes, error: e5 }, { data: weights, error: e6 }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, active").eq("role", "eleve").order("active", { ascending: false }).order("full_name"),
    supabase.from("programs").select("id, title").is("student_id", null).eq("archived", false).order("title"),
    getSettings(),
    supabase.from("records").select("student_id, lift, kg"),
    supabase.from("programs").select(LIGHT_TREE).not("student_id", "is", null).eq("archived", false),
    supabase.from("student_details").select("student_id, weight_class"),
    supabase.from("body_weights").select("student_id, kg").order("measured_on", { ascending: false }).limit(1000),
  ]);
  if (error || e2 || e3 || e4 || e5 || e6) throw new Error((error ?? e2 ?? e3 ?? e4 ?? e5 ?? e6)!.message);
  const board = data.filter((p) => p.active).map((p) => ({ ...p, best: maxes((records as unknown as (LiftRecord & { student_id: string })[]).filter((r) => r.student_id === p.id)) })).filter((p) => total(p.best)).sort((a, b) => total(b.best) - total(a.best));
  const mark = (p: (typeof board)[number]) => {
    const kg = weights!.find((w) => w.student_id === p.id)?.kg;
    return LEVELS[level("total", total(p.best), weightClass(classes!.find((c) => c.student_id === p.id)?.weight_class, kg === undefined ? undefined : Number(kg))).index];
  };
  const now = today(settings.timezone), nextMonday = addDays(mondayOf(now), 7);
  return (
    <>
      <h1>Élèves</h1>
      <details className="card" open={!data.length}>
        <summary className="font-semibold">Inviter un élève</summary>
        <div className="mt-4"><InviteForm templates={templates!} start={nextMonday} /></div>
      </details>
      {!data.length ? <Empty>Tes élèves apparaîtront ici.</Empty> : (
        <Folders>
          {data.map((p) => {
            const x = progress((programs as unknown as Program[]).filter((g) => g.student_id === p.id), now);
            return <Folder key={p.id} href={`/coach/eleves/${p.id}`} name="dossier" title={p.full_name} info={!p.active ? "Accès désactivé" : x.title ? `${x.title}${x.total ? ` · ${x.done} / ${x.total}` : ""}` : "Aucun programme"} alert={p.active && x.finished ? "🏁 Programme fini" : undefined} />;
          })}
        </Folders>
      )}
      {board.length > 0 && <section className="space-y-3"><h2>Records de l&apos;équipe</h2>
        <div className="card overflow-x-auto p-0"><table className="w-full text-sm tabular-nums"><thead><tr className="border-b border-line text-left text-mute"><th className="px-4 py-3 font-medium">Élève</th><th className="px-3 py-3 text-right font-medium">Total</th>{LIFT_KEYS.map((l) => <th key={l} className="px-3 py-3 text-right font-medium">{LIFTS[l]}</th>)}</tr></thead>
          <tbody>{board.map((p) => <tr key={p.id} className="border-b border-line last:border-0"><th scope="row" className="px-4 py-3 text-left font-medium"><Link href={`/coach/eleves/${p.id}?d=records`}>{p.full_name}<span className="block text-xs text-mute">{mark(p).mark} {mark(p).name}</span></Link></th><td className="px-3 py-3 text-right font-bold text-accent-ink">{num(total(p.best))}</td>{LIFT_KEYS.map((l) => <td key={l} className="px-3 py-3 text-right">{p.best[l] === undefined ? "—" : num(p.best[l])}</td>)}</tr>)}</tbody></table></div>
        <p className="text-sm text-mute">Visible par toi seul. Charges en kg.</p></section>}
    </>
  );
}
