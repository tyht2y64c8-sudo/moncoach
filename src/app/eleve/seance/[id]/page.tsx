import { notFound } from "next/navigation";
import { isUuid } from "@/lib/actions-util";
import { getRecords } from "@/lib/athlete";
import { today } from "@/lib/dates";
import { maxes } from "@/lib/lifts";
import { getSettings, requireStudent } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { SetLog, Workout, WorkoutLog } from "@/lib/types";
import { Session } from "./session";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [profile, s] = await Promise.all([requireStudent(), getSettings()]);
  if (!isUuid(id)) notFound();
  const supabase = await db();
  const [{ data: workout, error }, { data: logs, error: logError }, records, checkin] = await Promise.all([
    supabase.from("workouts").select("*, workout_exercises(*, exercises(*))").eq("id", id).maybeSingle(),
    supabase.from("workout_logs").select("*, set_logs(*)").eq("student_id", profile.id)
      .order("performed_on", { ascending: false }).order("updated_at", { ascending: false }).limit(40),
    getRecords(profile.id),
    supabase.from("checkins").select("fatigue").eq("student_id", profile.id).eq("day", today(s.timezone)).maybeSingle(),
  ]);
  if (error || logError) throw new Error((error ?? logError)!.message);
  if (!workout) notFound();
  const all = logs as unknown as WorkoutLog[];
  let log = all.find((l) => l.workout_id === id) ?? null;
  if (!log) {
    // Séance plus ancienne que les 40 dernières.
    const { data } = await supabase.from("workout_logs").select("*, set_logs(*)").eq("workout_id", id).eq("student_id", profile.id).maybeSingle();
    log = data as unknown as WorkoutLog | null;
  }
  // Dernière performance connue pour chaque exercice.
  const previous: Record<string, SetLog[]> = {};
  for (const l of all) {
    if (l.workout_id === id) continue;
    for (const set of l.set_logs) {
      if (!set.done || !set.exercise_id) continue;
      if (!all.slice(0, all.indexOf(l)).some((x) => x.workout_id !== id && x.set_logs.some((y) => y.done && y.exercise_id === set.exercise_id))) {
        (previous[set.exercise_id] ??= []).push(set);
      }
    }
  }
  return <Session userId={profile.id} workout={workout as unknown as Workout} log={log} previous={previous} settings={s} best={maxes(records)} fatigue={s.show_checkin ? checkin.data?.fatigue ?? null : null} />;
}
