import type { Metadata } from "next";
import Link from "next/link";
import { LiftBoard, Trophies } from "@/components/athlete";
import { ActionForm, Field } from "@/components/form";
import { History } from "@/components/history";
import { Levels } from "@/components/levels";
import { LineChart } from "@/components/line-chart";
import { ProgressCharts } from "@/components/progress";
import { Volume } from "@/components/volume";
import { getGoals, getRecords, getStatLogs, getWeightClass } from "@/lib/athlete";
import { maxes } from "@/lib/lifts";
import { badges, stats } from "@/lib/stats";
import { today } from "@/lib/dates";
import { getSettings, requireStudent } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { WorkoutLog } from "@/lib/types";
import { addWeight } from "../actions";

export const metadata: Metadata = { title: "Mes progrès" };
export default async function Page() {
  const [profile, s] = await Promise.all([requireStudent(), getSettings()]);
  const supabase = await db();
  const [logs, weights, records, goals, light, weightClass] = await Promise.all([
    supabase.from("workout_logs").select("*, set_logs(*)").eq("student_id", profile.id).order("performed_on", { ascending: false }).limit(200),
    supabase.from("body_weights").select("measured_on, kg").eq("student_id", profile.id).order("measured_on", { ascending: false }).limit(400),
    getRecords(profile.id), getGoals(profile.id), getStatLogs(profile.id), getWeightClass(profile.id),
  ]);
  if (logs.error || weights.error) throw new Error((logs.error ?? weights.error)!.message);
  const list = logs.data as unknown as WorkoutLog[];
  const numbers = stats(light, today(s.timezone));
  return (
    <>
      <h1>Mes progrès</h1>
      <Levels best={maxes(records)} weightClass={weightClass} />
      <section className="space-y-3"><h2>Mes records</h2><LiftBoard student={profile.id} records={records} goals={goals} /></section>
      <Trophies list={badges(numbers, maxes(records))} />
      <Volume weeks={numbers.weeks} />
      {s.show_body_weight && (
        <section className="space-y-3">
          <h2>Poids du corps</h2>
          {profile.health_consent ? (
            <>
              <LineChart title="Poids" unit="kg" points={[...weights.data!].reverse().map((w) => ({ date: w.measured_on, value: Number(w.kg) }))} />
              <ActionForm action={addWeight} submit="Ajouter" reset className="card space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Poids (kg)" name="kg" inputMode="decimal" required />
                  <Field label="Date" name="date" type="date" defaultValue={today(s.timezone)} max={today(s.timezone)} required />
                </div>
              </ActionForm>
            </>
          ) : <p className="text-mute">Le suivi du poids demande ton accord santé. <Link className="link" href="/eleve/profil">Modifier mon choix</Link></p>}
        </section>
      )}
      {s.show_progress && <section className="space-y-3"><h2>Charges</h2><ProgressCharts logs={list} /></section>}
      <section className="space-y-3"><h2>Historique</h2><History logs={list} /></section>
    </>
  );
}
