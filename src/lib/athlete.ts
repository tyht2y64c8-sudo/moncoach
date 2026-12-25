import "server-only";
import { cache } from "react";
import type { Attempt, Goal, LiftRecord } from "./lifts";
import { weightClass } from "./lifts";
import type { StatLog } from "./stats";
import { db } from "./supabase";
import type { Message } from "./types";

export const getRecords = cache(async (student: string) => {
  const { data, error } = await (await db()).from("records").select("id, lift, kg, achieved_on, note").eq("student_id", student).order("achieved_on", { ascending: false, nullsFirst: false }).order("kg", { ascending: false });
  if (error) throw new Error(error.message);
  return data as LiftRecord[];
});
/** Catégorie de poids : fixée par le coach, sinon d'après le dernier poids. Vide si on ne sait pas. */
export const getWeightClass = cache(async (student: string) => {
  const supabase = await db();
  const [details, weight] = await Promise.all([
    supabase.from("student_details").select("weight_class").eq("student_id", student).maybeSingle(),
    supabase.from("body_weights").select("kg").eq("student_id", student).order("measured_on", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (details.error || weight.error) throw new Error((details.error ?? weight.error)!.message);
  return weightClass(details.data?.weight_class, weight.data ? Number(weight.data.kg) : undefined);
});
/** Photo de fond : adresse et voile, sans l'image elle-même. */
export const getBackground = cache(async (student: string) => {
  const { data, error } = await (await db()).from("backgrounds").select("veil, updated_at, colors").eq("student_id", student).maybeSingle();
  if (error) throw new Error(error.message);
  return data && { src: `/fond?v=${Date.parse(data.updated_at)}-${student.slice(0, 8)}`, veil: data.veil as number, colors: data.colors as string | null };
});
export async function getGoals(student: string) {
  const { data, error } = await (await db()).from("goals").select("lift, kg").eq("student_id", student);
  if (error) throw new Error(error.message);
  return data as Goal[];
}
export async function getAttempts(events: string[]) {
  if (!events.length) return [];
  const { data, error } = await (await db()).from("attempts").select("event_id, lift, n, kg, good").in("event_id", events);
  if (error) throw new Error(error.message);
  return data as (Attempt & { event_id: string })[];
}
export async function getStatLogs(student: string) {
  const { data, error } = await (await db()).from("workout_logs").select("performed_on, finished_at, set_logs(reps, load_kg, done)").eq("student_id", student).order("performed_on", { ascending: false }).limit(500);
  if (error) throw new Error(error.message);
  return data as unknown as StatLog[];
}
export async function getMessages(student: string) {
  const { data, error } = await (await db()).from("messages").select("*, workout_logs(workout_title, performed_on)").eq("student_id", student).order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  return (data as unknown as Message[]).reverse();
}
/** Messages non lus : ceux du coach pour un élève, ceux des élèves pour le coach. */
export async function countUnread(student?: string) {
  let q = (await db()).from("messages").select("id", { count: "exact", head: true }).eq("from_coach", Boolean(student)).is("read_at", null);
  if (student) q = q.eq("student_id", student);
  return (await q).count ?? 0;
}
