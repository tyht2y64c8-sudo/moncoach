import "server-only";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./supabase";
import type { Profile, Settings } from "./types";

export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await db();
  const { data, error: authError } = await supabase.auth.getUser();
  // Coupure passagère : la personne est toujours connectée, on ne lui redemande pas son mot de passe.
  if (authError && (isAuthRetryableFetchError(authError) || authError.status === 429 || (authError.status ?? 0) >= 500)) throw new Error("Connexion momentanément indisponible");
  if (!data.user) return null;
  const { data: profile, error } = await supabase
    .from("profiles").select("id, role, full_name, email, active, health_consent").eq("id", data.user.id).maybeSingle();
  if (error) throw new Error(error.message);
  return profile as Profile | null;
});

export const getSettings = cache(async (): Promise<Settings> => {
  const { data, error } = await (await db()).from("app_settings")
    .select("app_name, tagline, accent, theme, welcome_message, rest_day_message, finish_message, contact_url, timezone, show_progress, show_body_weight, show_rpe, show_tempo, show_checkin, show_messages, show_tools, show_guides, fatigue_up, fatigue_down, privacy_text, updated_at")
    .single();
  if (error) throw new Error(error.message);
  return data as Settings;
});

/** Couleur de texte choisie par la personne connectée. En cas de souci, couleur d'origine. */
export const getInk = cache(async (): Promise<string | null> => {
  const me = await getProfile().catch(() => null);
  if (!me) return null;
  const { data } = await (await db()).from("preferences").select("ink").eq("user_id", me.id).maybeSingle();
  return data?.ink ?? null;
});

/** Couleurs de la photo de fond de la personne connectée : principale et seconde. Null : couleurs de l'application. */
export const getPhotoColors = cache(async (): Promise<string[] | null> => {
  const me = await getProfile().catch(() => null);
  if (!me?.active) return null;
  const { data } = await (await db()).from("backgrounds").select("colors").eq("student_id", me.id).maybeSingle();
  return data?.colors?.split(",") ?? null;
});

export async function requireCoach() {
  const profile = await getProfile();
  if (!profile) redirect("/connexion");
  if (profile.role !== "coach") redirect("/eleve");
  return profile;
}

export async function requireStudent({ consent = true } = {}) {
  const profile = await getProfile();
  if (!profile) redirect("/connexion");
  if (profile.role !== "eleve") redirect("/coach");
  if (!profile.active) redirect("/acces-suspendu");
  if (consent && profile.health_consent === null) redirect("/bienvenue");
  return profile;
}
