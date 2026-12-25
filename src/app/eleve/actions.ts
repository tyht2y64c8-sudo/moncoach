"use server";
import { revalidatePath } from "next/cache";
import { fail, isUuid, text } from "@/lib/actions-util";
import { getWeightClass } from "@/lib/athlete";
import { isDate, today } from "@/lib/dates";
import { getProfile, getSettings, requireStudent } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { ActionResult } from "@/lib/types";

export type SetInput = { we: string; n: number; reps: number | null; kg: number | null; done: boolean };
const num = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? v : null);

export async function saveLog(input: { workout: string; sets: SetInput[]; feeling: number | null; comment: string; finished: boolean }): Promise<ActionResult> {
  const profile = await getProfile();
  if (!profile || !profile.active) return { error: "Ta session a expiré. Reconnecte-toi : ta saisie est gardée sur ce téléphone." };
  if (!isUuid(input.workout) || !Array.isArray(input.sets) || input.sets.length > 500) return { error: "Séance invalide." };
  const settings = await getSettings();
  const { error } = await (await db()).rpc("save_workout_log", {
    p_workout: input.workout, p_date: today(settings.timezone), p_finished: input.finished === true,
    p_feeling: input.feeling && input.feeling >= 1 && input.feeling <= 5 ? Math.round(input.feeling) : null,
    p_comment: String(input.comment ?? "").slice(0, 4000),
    p_sets: input.sets.map((s) => {
      const reps = num(s.reps, 1000);
      return { we: s.we, n: s.n, reps: reps === null ? null : Math.round(reps), kg: num(s.kg, 2000), done: s.done === true };
    }),
  });
  if (error) return fail(error);
  if (input.finished) revalidatePath("/eleve", "layout");
  return { ok: "Enregistré" };
}

/** Couleur du texte de son écran. null : retour à la couleur d'origine. */
export async function saveInk(ink: string | null): Promise<ActionResult> {
  const profile = await requireStudent();
  if (ink !== null && !/^#[0-9a-f]{6}$/i.test(String(ink))) return { error: "Couleur inconnue." };
  const table = (await db()).from("preferences");
  const { error } = ink ? await table.upsert({ user_id: profile.id, ink }) : await table.delete().eq("user_id", profile.id);
  if (error) return fail(error, "La couleur n'est pas enregistrée. Réessaie.");
  revalidatePath("/", "layout");
  return { ok: "✓ Couleur appliquée" };
}

/** Cale le programme : la séance choisie tombe le jour voulu, les suivantes suivent. */
export async function placeProgram(program: string, workout: string, on: string): Promise<ActionResult> {
  await requireStudent();
  if (!isDate(String(on))) return { error: "Choisis un jour." };
  const { error } = await (await db()).rpc("place_program", { p_program: program, p_workout: workout, p_on: on });
  if (error) return fail(error, "Ton programme n'est pas calé. Réessaie.");
  revalidatePath("/", "layout");
  return { ok: "✓ Programme calé" };
}

export async function saveCheckin(_: ActionResult, d: FormData): Promise<ActionResult> {
  const profile = await requireStudent();
  if (!profile.health_consent) return { error: "Active d'abord ton accord santé dans ton profil." };
  const [fatigue, sleep, joints] = ["fatigue", "sleep", "joints"].map((k) => Number(d.get(k)));
  if (![fatigue, sleep, joints].every((v) => v === 1 || v === 2 || v === 3)) return { error: "Choisis une réponse sur chaque ligne." };
  const { error } = await (await db()).from("checkins").upsert({ student_id: profile.id, day: today((await getSettings()).timezone), fatigue, sleep, joints, note: text(d, "note", 500) });
  if (error) return fail(error);
  revalidatePath("/eleve", "layout");
  return { ok: "Forme enregistrée." };
}

export async function addWeight(_: ActionResult, d: FormData): Promise<ActionResult> {
  const profile = await requireStudent();
  if (!profile.health_consent) return { error: "Active d'abord ton accord santé dans ton profil." };
  const kg = Number(text(d, "kg", 10).replace(",", ".")), date = text(d, "date", 10);
  if (!(kg >= 20 && kg <= 400)) return { error: "Indique un poids entre 20 et 400 kg." };
  if (!isDate(date) || date > today((await getSettings()).timezone)) return { error: "Choisis une date valide, pas dans le futur." };
  const { error } = await (await db()).from("body_weights").upsert({ student_id: profile.id, measured_on: date, kg }, { onConflict: "student_id,measured_on" });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  const category = await getWeightClass(profile.id);
  return { ok: `Poids enregistré.${category ? ` Catégorie : ${category}.` : ""}` };
}
