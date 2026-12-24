import "server-only";
import { db } from "./supabase";

/** Date (ms) de la dernière modification du programme en cours d'un élève. 0 : aucun, ou lecture impossible. */
export async function programStamp(student: string) {
  const { data } = await (await db()).from("programs").select("updated_at").eq("student_id", student).eq("archived", false).order("updated_at", { ascending: false }).limit(1).maybeSingle();
  return data ? Date.parse(data.updated_at) : 0;
}
