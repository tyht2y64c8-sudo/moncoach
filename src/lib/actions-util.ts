import "server-only";
import type { ActionResult } from "./types";

export const text = (d: FormData, key: string, max = 4000) => String(d.get(key) ?? "").trim().slice(0, max);
export const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);

export function fail(error: { message: string; code?: string }, message = "L'enregistrement a échoué. Réessaie."): ActionResult {
  console.error(error.code ?? "", error.message);
  return { error: message };
}
export function passwordError(password: string, again: string) {
  if (password.length < 8) return "Choisis un mot de passe d'au moins 8 caractères.";
  if (new TextEncoder().encode(password).length > 72) return "Ce mot de passe est trop long.";
  if (password !== again) return "Les deux mots de passe sont différents.";
  return null;
}
