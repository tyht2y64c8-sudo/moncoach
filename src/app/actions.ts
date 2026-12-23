"use server";
import { createHash, timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { fail, passwordError, text } from "@/lib/actions-util";
import { getProfile, requireStudent } from "@/lib/session";
import { admin, db } from "@/lib/supabase";
import type { ActionResult } from "@/lib/types";

const sha = (v: string) => createHash("sha256").update(v).digest();

export async function login(_: ActionResult, d: FormData): Promise<ActionResult> {
  const { error } = await (await db()).auth.signInWithPassword({
    email: text(d, "email", 200).toLowerCase(), password: String(d.get("password") ?? ""),
  });
  if (error) {
    return { error: error.status === 400 ? "Email ou mot de passe incorrect." : "Connexion impossible pour le moment. Réessaie dans un instant." };
  }
  redirect("/");
}

export async function logout() {
  await (await db()).auth.signOut({ scope: "local" });
  redirect("/connexion");
}

/** Création du compte coach : une seule fois, protégée par SETUP_CODE. */
export async function setup(_: ActionResult, d: FormData): Promise<ActionResult> {
  const code = process.env.SETUP_CODE ?? "";
  if (code.length < 12) return { error: "SETUP_CODE n'est pas configuré (12 caractères minimum)." };
  if (!timingSafeEqual(sha(text(d, "code", 200)), sha(code))) return { error: "Code d'installation incorrect." };
  const name = text(d, "name", 120), email = text(d, "email", 200).toLowerCase(), password = String(d.get("password") ?? "");
  if (!name || !email.includes("@")) return { error: "Indique ton nom et ton email." };
  const bad = passwordError(password, String(d.get("again") ?? ""));
  if (bad) return { error: bad };

  const root = admin();
  const { count, error: readError } = await root.from("profiles").select("id", { count: "exact", head: true }).eq("role", "coach");
  if (readError) return fail(readError);
  if (count) return { error: "Le compte coach existe déjà. Connecte-toi." };
  const { data, error } = await root.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) return fail(error, "Impossible de créer ce compte. L'email est peut-être déjà utilisé.");
  const { error: profileError } = await root.from("profiles").insert({ id: data.user.id, role: "coach", full_name: name, email });
  if (profileError) {
    await root.auth.admin.deleteUser(data.user.id);
    return fail(profileError);
  }
  await (await db()).auth.signInWithPassword({ email, password });
  redirect("/coach");
}

/** L'élève choisit son mot de passe depuis son lien personnel (usage unique, 7 jours). */
export async function acceptLink(token: string, _: ActionResult, d: FormData): Promise<ActionResult> {
  const password = String(d.get("password") ?? "");
  const bad = passwordError(password, String(d.get("again") ?? ""));
  if (bad) return { error: bad };
  const root = admin();
  const hash = sha(String(token)).toString("hex");
  const { data: link, error } = await root.from("access_links").update({ used_at: new Date().toISOString() })
    .eq("token_hash", hash).is("used_at", null).gt("expires_at", new Date().toISOString())
    .select("user_id, profiles(email)").maybeSingle();
  if (error) return fail(error);
  if (!link) return { error: "Ce lien a expiré ou a déjà servi. Demande un nouveau lien à ton coach." };
  const { error: updateError } = await root.auth.admin.updateUserById(link.user_id, { password });
  if (updateError) {
    await root.from("access_links").update({ used_at: null }).eq("token_hash", hash);
    return fail(updateError, "Ce mot de passe a été refusé. Choisis-en un autre, plus long.");
  }
  const { email } = link.profiles as unknown as { email: string };
  await (await db()).auth.signInWithPassword({ email, password });
  redirect("/");
}

export async function changePassword(_: ActionResult, d: FormData): Promise<ActionResult> {
  const profile = await getProfile();
  if (!profile) redirect("/connexion");
  const password = String(d.get("password") ?? "");
  const bad = passwordError(password, String(d.get("again") ?? ""));
  if (bad) return { error: bad };
  const supabase = await db();
  const { error: wrong } = await supabase.auth.signInWithPassword({ email: profile.email, password: String(d.get("current") ?? "") });
  if (wrong) return { error: "Le mot de passe actuel est incorrect." };
  const { error } = await admin().auth.admin.updateUserById(profile.id, { password });
  if (error) return fail(error, "Ce mot de passe a été refusé. Choisis-en un autre.");
  return { ok: "Mot de passe modifié." };
}

export async function setConsent(value: boolean, _: ActionResult, _d: FormData): Promise<ActionResult> {
  await requireStudent({ consent: false });
  const { error } = await (await db()).rpc("set_health_consent", { p_ok: value === true });
  if (error) return fail(error);
  redirect("/eleve");
}
