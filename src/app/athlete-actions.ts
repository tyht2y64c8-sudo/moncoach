"use server";
// Actions communes au coach et à l'élève. Les règles RLS limitent l'élève à ses propres données.
import { COLORS } from "@/lib/palette";
import { revalidatePath } from "next/cache";
import { fail, isUuid, text } from "@/lib/actions-util";
import { isDate, today } from "@/lib/dates";
import { LIFTS, LIFT_KEYS, type Lift } from "@/lib/lifts";
import { getProfile, getSettings } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { ActionResult } from "@/lib/types";

const EXPIRED = { error: "Ta session a expiré. Reconnecte-toi." };
const refresh = () => revalidatePath("/", "layout");

/** Profil autorisé à agir pour cet élève : le coach, ou l'élève lui-même. */
async function allowed(student: string) {
  const me = await getProfile();
  return me?.active && isUuid(student) && (me.role === "coach" || me.id === student) ? me : null;
}
const kilos = (raw: string) => {
  const kg = Number(raw.replace(",", "."));
  return raw && kg >= 0 && kg <= 600 ? Math.round(kg * 100) / 100 : null;
};

export async function addRecord(student: string, _: ActionResult, d: FormData): Promise<ActionResult> {
  if (!(await allowed(student))) return EXPIRED;
  const lift = text(d, "lift", 20), kg = kilos(text(d, "kg", 10)), date = text(d, "date", 10);
  if (!(lift in LIFTS) || kg === null) return { error: "Indique une charge entre 0 et 600 kg." };
  if (date && (!isDate(date) || date > today((await getSettings()).timezone))) return { error: "Choisis une date valide, pas dans le futur." };
  const { error } = await (await db()).from("records").insert({ student_id: student, lift, kg, achieved_on: date || null, note: text(d, "note", 200) });
  if (error) return fail(error);
  refresh();
  return { ok: "Record enregistré." };
}

export async function deleteRecord(id: string, _: ActionResult, _d: FormData): Promise<ActionResult> {
  if (!(await getProfile()) || !isUuid(id)) return EXPIRED;
  const { error } = await (await db()).from("records").delete().eq("id", id);
  if (error) return fail(error);
  refresh();
  return { ok: "Record supprimé." };
}

export async function saveAttempts(event: string, list: { lift: Lift; n: number; kg: string; good: boolean | null }[]): Promise<ActionResult> {
  const me = await getProfile();
  if (!me?.active || !isUuid(event)) return EXPIRED;
  if (!Array.isArray(list) || list.length > 12) return { error: "Feuille de match invalide." };
  const rows = [];
  for (const a of list) {
    if (!LIFT_KEYS.includes(a.lift) || ![1, 2, 3].includes(a.n)) return { error: "Feuille de match invalide." };
    const raw = String(a.kg ?? "").trim(), kg = kilos(raw);
    if (raw && kg === null) return { error: `${LIFTS[a.lift]}, essai ${a.n} : charge invalide.` };
    rows.push({ event_id: event, lift: a.lift, n: a.n, kg, good: kg === null || typeof a.good !== "boolean" ? null : a.good });
  }
  const { error } = await (await db()).from("attempts").upsert(rows);
  if (error) return fail(error);
  refresh();
  return { ok: "Feuille de match enregistrée." };
}

export async function sendMessage(student: string, log: string | null, _: ActionResult, d: FormData): Promise<ActionResult> {
  const me = await allowed(student);
  if (!me) return EXPIRED;
  const body = text(d, "body");
  if (!body) return { error: "Écris ton message." };
  const { error } = await (await db()).from("messages").insert({ student_id: student, from_coach: me.role === "coach", body, log_id: isUuid(log) ? log : null });
  if (error) return fail(error, "Le message n'est pas parti. Réessaie.");
  refresh();
  return { ok: "Message envoyé." };
}

export async function markRead(student: string) {
  const me = await allowed(student);
  if (!me) return;
  await (await db()).from("messages").update({ read_at: new Date().toISOString() }).eq("student_id", student).eq("from_coach", me.role !== "coach").is("read_at", null);
  refresh();
}

// Photo de fond : chacun, élève ou coach, ne gère que la sienne.
export async function saveBackground(_: ActionResult, d: FormData): Promise<ActionResult> {
  const profile = await getProfile();
  if (!profile?.active) return EXPIRED;
  const image = String(d.get("image") ?? ""), veil = Math.min(90, Math.max(50, Math.round(Number(d.get("veil"))) || 65));
  // Signature d'un fichier JPEG.
  if (image && (!/^\/9j\/[A-Za-z0-9+/=]+$/.test(image) || image.length >= 900_000)) return { error: "Cette photo n'est pas utilisable. Essaie-en une autre." };
  const wish = String(d.get("colors") ?? ""), colors = COLORS.test(wish) ? wish : null;
  const table = (await db()).from("backgrounds"), updated_at = new Date().toISOString();
  const { data, error } = image ? await table.upsert({ student_id: profile.id, image, veil, colors, updated_at }).select("veil") : await table.update({ veil, colors }).eq("student_id", profile.id).select("veil");
  if (error) return fail(error, "La photo n'est pas enregistrée. Réessaie.");
  if (!data.length) return { error: "Choisis d'abord une photo." };
  refresh();
  return { ok: "Fond enregistré." };
}

export async function deleteBackground(_: ActionResult, _d: FormData): Promise<ActionResult> {
  const profile = await getProfile();
  if (!profile?.active) return EXPIRED;
  const { error } = await (await db()).from("backgrounds").delete().eq("student_id", profile.id);
  if (error) return fail(error);
  refresh();
  return { ok: "Photo retirée." };
}
