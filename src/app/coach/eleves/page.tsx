import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field } from "@/components/form";
import { Empty } from "@/components/ui";
import { addDays, mondayOf, today } from "@/lib/dates";
import { LIFTS, LIFT_KEYS, type LiftRecord, maxes, num, total } from "@/lib/lifts";
import { getSettings, requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import { inviteStudent } from "../actions";

export const metadata: Metadata = { title: "Élèves" };
export default async function Page() {
  await requireCoach();
  const supabase = await db();
  const [{ data, error }, { data: templates, error: e2 }, settings, { data: records, error: e3 }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, active").eq("role", "eleve").order("active", { ascending: false }).order("full_name"),
    supabase.from("programs").select("id, title").is("student_id", null).eq("archived", false).order("title"),
    getSettings(),
    supabase.from("records").select("student_id, lift, kg"),
  ]);
  if (error || e2 || e3) throw new Error((error ?? e2 ?? e3)!.message);
  const board = data.filter((p) => p.active).map((p) => ({ ...p, best: maxes((records as unknown as (LiftRecord & { student_id: string })[]).filter((r) => r.student_id === p.id)) })).filter((p) => total(p.best)).sort((a, b) => total(b.best) - total(a.best));
  const nextMonday = addDays(mondayOf(today(settings.timezone)), 7);
  return (
    <>
      <h1>Élèves</h1>
      <details className="card" open={!data.length}>
        <summary className="font-semibold">Inviter un élève</summary>
        <div className="mt-4"><ActionForm action={inviteStudent} submit="Créer son accès" reset>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Nom" name="name" required /><Field label="Email" name="email" type="email" required /></div>
          <Field label="Objectif (facultatif)" name="objective" />
          {templates!.length > 0 && <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="label">Son programme</span><select name="program" className="field" defaultValue=""><option value="">Plus tard</option>{templates!.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select>
              <span className="mt-1 block text-sm text-mute">Visible par toi et par cet élève uniquement.</span></label>
            <Field label="Semaine de départ" name="start" type="date" defaultValue={nextMonday} hint="Démarre le lundi de cette semaine." />
          </div>}
        </ActionForm></div>
      </details>
      {!data.length ? <Empty>Tes élèves apparaîtront ici.</Empty> : (
        <ul className="list">
          {data.map((p) => (
            <li key={p.id}><Link href={`/coach/eleves/${p.id}`} className="flex min-h-14 items-center justify-between gap-4 px-4 py-3">
              <span className="min-w-0"><span className="block font-medium">{p.full_name}</span><span className="block truncate text-sm text-mute">{p.email}</span></span>
              {!p.active && <span className="shrink-0 text-sm text-bad">Accès désactivé</span>}
            </Link></li>
          ))}
        </ul>
      )}
      {board.length > 0 && <section className="space-y-3"><h2>Records de l&apos;équipe</h2>
        <div className="card overflow-x-auto p-0"><table className="w-full text-sm tabular-nums"><thead><tr className="border-b border-line text-left text-mute"><th className="px-4 py-3 font-medium">Élève</th><th className="px-3 py-3 text-right font-medium">Total</th>{LIFT_KEYS.map((l) => <th key={l} className="px-3 py-3 text-right font-medium">{LIFTS[l]}</th>)}</tr></thead>
          <tbody>{board.map((p) => <tr key={p.id} className="border-b border-line last:border-0"><th scope="row" className="px-4 py-3 text-left font-medium"><Link href={`/coach/eleves/${p.id}#records`}>{p.full_name}</Link></th><td className="px-3 py-3 text-right font-bold text-accent-ink">{num(total(p.best))}</td>{LIFT_KEYS.map((l) => <td key={l} className="px-3 py-3 text-right">{p.best[l] === undefined ? "—" : num(p.best[l])}</td>)}</tr>)}</tbody></table></div>
        <p className="text-sm text-mute">Visible par toi seul. Charges en kg.</p></section>}
    </>
  );
}
