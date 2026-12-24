"use server";
import { revalidatePath } from "next/cache";
import { fail, isUuid, text } from "@/lib/actions-util";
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

export async function saveBackground(_: ActionResult, d: FormData): Promise<ActionResult> {
  const profile = await requireStudent();
  const image = String(d.get("image") ?? ""), veil = Math.min(90, Math.max(50, Math.round(Number(d.get("veil"))) || 65));
  // Signature d'un fichier JPEG.
  if (image && (!/^\/9j\/[A-Za-z0-9+/=]+$/.test(image) || image.length >= 900_000)) return { error: "Cette photo n'est pas utilisable. Essaie-en une autre." };
  const table = (await db()).from("backgrounds"), updated_at = new Date().toISOString();
  const { data, error } = image ? await table.upsert({ student_id: profile.id, image, veil, updated_at }).select("veil") : await table.update({ veil }).eq("student_id", profile.id).select("veil");
  if (error) return fail(error, "La photo n'est pas enregistrée. Réessaie.");
  if (!data.length) return { error: "Choisis d'abord une photo." };
  revalidatePath("/eleve", "layout");
  return { ok: "Fond enregistré." };
}

export async function deleteBackground(_: ActionResult, _d: FormData): Promise<ActionResult> {
  const profile = await requireStudent();
  const { error } = await (await db()).from("backgrounds").delete().eq("student_id", profile.id);
  if (error) return fail(error);
  revalidatePath("/eleve", "layout");
  return { ok: "Photo retirée." };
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
  revalidatePath("/eleve/progres");
  return { ok: "Poids enregistré." };
}
