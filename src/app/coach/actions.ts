"use server";
import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import base from "@/lib/exercices-base.json";
import { fail, isUuid, text } from "@/lib/actions-util";
import { isDate, mondayOf } from "@/lib/dates";
import { KINDS } from "@/lib/events";
import { LIFTS, LIFT_KEYS } from "@/lib/lifts";
import { getSettings, requireCoach } from "@/lib/session";
import { admin, db } from "@/lib/supabase";
import type { ActionResult, Exercise } from "@/lib/types";

const refresh = () => revalidatePath("/", "layout");

// ───────────── Élèves ─────────────

async function makeLink(userId: string) {
  const root = admin();
  const token = randomBytes(32).toString("base64url");
  // Un nouveau lien annule les précédents.
  const { error: clearError } = await root.from("access_links").delete().eq("user_id", userId);
  if (clearError) throw new Error(clearError.message);
  const { error } = await root.from("access_links").insert({
    user_id: userId, token_hash: createHash("sha256").update(token).digest("hex"),
    expires_at: new Date(Date.now() + 7 * 86400_000).toISOString(),
  });
  if (error) throw new Error(error.message);
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return `${h.get("x-forwarded-proto") ?? "http"}://${host}/invitation/${token}`;
}

async function deliver(userId: string, email: string): Promise<ActionResult> {
  let link: string;
  try { link = await makeLink(userId); } catch (e) { return fail(e as Error, "Le lien n'a pas pu être créé. Réessaie depuis la fiche de l'élève."); }
  const { RESEND_API_KEY: key, EMAIL_FROM: from } = process.env;
  if (!key || !from) return { ok: "Lien créé. Envoie-le à ton élève :", link };
  const { app_name } = await getSettings();
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [email], subject: `Ton accès à ${app_name}`, text: `Bonjour,\n\nVoici ton lien personnel pour accéder à ${app_name} (valable 7 jours) :\n${link}\n\nÀ bientôt !` }),
      signal: AbortSignal.timeout(10_000),
    });
    if (r.ok) return { ok: `Email envoyé à ${email}. Tu peux aussi partager le lien :`, link };
    console.error("Resend", r.status);
  } catch (e) { console.error("Resend", (e as Error).message); }
  return { ok: "L'email n'est pas parti. Envoie toi-même ce lien :", link };
}

export async function inviteStudent(_: ActionResult, d: FormData): Promise<ActionResult> {
  await requireCoach();
  const name = text(d, "name", 120), email = text(d, "email", 200).toLowerCase();
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) return { error: "Indique un nom et un email valides." };
  const root = admin();
  const { data, error } = await root.auth.admin.createUser({ email, password: randomBytes(32).toString("base64url"), email_confirm: true });
  if (error) return fail(error, error.code === "email_exists" ? "Cet email est déjà utilisé." : "Impossible de créer ce compte. Vérifie l'email.");
  const id = data.user.id;
  const { error: e1 } = await root.from("profiles").insert({ id, role: "eleve", full_name: name, email });
  const { error: e2 } = e1 ? { error: e1 } : await root.from("student_details").insert({ student_id: id, objective: text(d, "objective") });
  if (e2) { await root.auth.admin.deleteUser(id); return fail(e2); }
  // Programme choisi dès l'invitation : l'élève reçoit sa propre copie.
  let assigned = "";
  const program = text(d, "program", 36), start = text(d, "start", 10);
  if (isUuid(program)) {
    const supabase = await db();
    const { data: source } = await supabase.from("programs").select("title").eq("id", program).is("student_id", null).maybeSingle();
    const { error: e3 } = source && isDate(start)
      ? await supabase.rpc("copy_program", { p_source: program, p_title: source.title, p_student: id, p_start: mondayOf(start) })
      : { error: new Error("Modèle ou date invalide") };
    if (e3) console.error("Assignation", e3.message);
    assigned = e3 ? "Attention : le programme n'a pas pu être donné, assigne-le depuis sa fiche. " : `Programme « ${source!.title} » donné. `;
  }
  revalidatePath("/coach", "layout");
  const sent = await deliver(id, email);
  return sent.ok ? { ...sent, ok: assigned + sent.ok } : sent;
}

async function findStudent(id: string) {
  await requireCoach();
  if (!isUuid(id)) return null;
  const { data } = await (await db()).from("profiles").select("id, email, active").eq("id", id).eq("role", "eleve").maybeSingle();
  return data;
}

export async function newLink(id: string, _: ActionResult, _d: FormData): Promise<ActionResult> {
  const student = await findStudent(id);
  return student ? deliver(student.id, student.email) : { error: "Élève introuvable." };
}

export async function toggleActive(id: string, _: ActionResult, _d: FormData): Promise<ActionResult> {
  const student = await findStudent(id);
  if (!student) return { error: "Élève introuvable." };
  const { error } = await (await db()).from("profiles").update({ active: !student.active }).eq("id", id);
  if (error) return fail(error);
  refresh();
  return { ok: student.active ? "Accès désactivé." : "Accès réactivé." };
}

export async function deleteStudent(id: string, _: ActionResult, d: FormData): Promise<ActionResult> {
  const student = await findStudent(id);
  if (!student) return { error: "Élève introuvable." };
  if (text(d, "confirm", 20).toUpperCase() !== "SUPPRIMER") return { error: "Écris SUPPRIMER pour confirmer." };
  const { error } = await admin().auth.admin.deleteUser(id);
  if (error) return fail(error, "La suppression a échoué. Réessaie.");
  refresh();
  redirect("/coach/eleves");
}

export async function saveStudent(id: string, _: ActionResult, d: FormData): Promise<ActionResult> {
  if (!(await findStudent(id))) return { error: "Élève introuvable." };
  const supabase = await db();
  const name = text(d, "name", 120);
  if (!name) return { error: "Le nom est obligatoire." };
  const now = new Date().toISOString();
  const details = { student_id: id, objective: text(d, "objective"), level: text(d, "level", 200), nickname: text(d, "nickname", 60), weight_class: text(d, "weight_class", 20), updated_at: now, ...(d.has("injuries") ? { injuries: text(d, "injuries") } : {}) };
  const results = [
    await supabase.from("profiles").update({ full_name: name }).eq("id", id),
    await supabase.from("student_details").upsert(details),
    await supabase.from("coach_notes").upsert({ student_id: id, body: text(d, "notes", 20000), updated_at: now }),
  ];
  const bad = results.find((r) => r.error)?.error;
  if (bad) return fail(bad, bad.message.includes("Consentement") ? "L'élève a retiré son accord santé : les blessures ne peuvent pas être enregistrées." : undefined);
  refresh();
  return { ok: "Fiche enregistrée." };
}

// ───────────── Calendrier ─────────────

export async function saveEvent(student: string, id: string | null, _: ActionResult, d: FormData): Promise<ActionResult> {
  if (!(await findStudent(student))) return { error: "Élève introuvable." };
  const row = { kind: text(d, "kind", 20), title: text(d, "title", 120), starts_on: text(d, "starts_on", 10), ends_on: text(d, "ends_on", 10) || null, location: text(d, "location", 200), notes: text(d, "notes") };
  if (!(row.kind in KINDS) || !row.title) return { error: "Donne un titre." };
  if (!isDate(row.starts_on) || (row.ends_on && !isDate(row.ends_on))) return { error: "Choisis une date valide." };
  if (row.ends_on === row.starts_on) row.ends_on = null;
  if (row.ends_on && row.ends_on < row.starts_on) return { error: "Le dernier jour doit être après le premier." };
  const table = (await db()).from("events");
  const { error } = await (id ? table.update(row).eq("id", id).eq("student_id", student) : table.insert({ ...row, student_id: student }));
  if (error) return fail(error);
  refresh();
  return { ok: id ? "Date modifiée." : "Ajouté au calendrier." };
}

export async function deleteEvent(student: string, id: string, _: ActionResult, _d: FormData): Promise<ActionResult> {
  await requireCoach();
  const { error } = await (await db()).from("events").delete().eq("id", id).eq("student_id", student);
  if (error) return fail(error);
  refresh();
  return { ok: "Date supprimée." };
}

// ───────────── Objectifs, guides, message à tous ─────────────

export async function saveGoals(student: string, _: ActionResult, d: FormData): Promise<ActionResult> {
  if (!(await findStudent(student))) return { error: "Élève introuvable." };
  const rows = [], empty = [];
  for (const lift of LIFT_KEYS) {
    const raw = text(d, lift, 10).replace(",", "."), kg = Number(raw);
    if (!raw) { empty.push(lift); continue; }
    if (!(kg >= 0 && kg <= 600)) return { error: `${LIFTS[lift]} : charge invalide.` };
    rows.push({ student_id: student, lift, kg });
  }
  const table = (await db()).from("goals");
  const results = [rows.length ? await table.upsert(rows) : null, empty.length ? await table.delete().eq("student_id", student).in("lift", empty) : null];
  const bad = results.find((r) => r?.error)?.error;
  if (bad) return fail(bad);
  refresh();
  return { ok: "Objectifs enregistrés." };
}

export async function saveGuide(id: string | null, _: ActionResult, d: FormData): Promise<ActionResult> {
  await requireCoach();
  const row = { title: text(d, "title", 120), category: text(d, "category", 60), body: text(d, "body", 20000), position: Math.min(999, Math.max(1, Number(text(d, "position", 3)) || 1)), published: d.has("published"), updated_at: new Date().toISOString() };
  if (!row.title) return { error: "Donne un titre." };
  const table = (await db()).from("guides");
  const { error } = await (id ? table.update(row).eq("id", id) : table.insert(row));
  if (error) return fail(error);
  refresh();
  return { ok: id ? "Guide enregistré." : "Guide ajouté." };
}

export async function deleteGuide(id: string, _: ActionResult, _d: FormData): Promise<ActionResult> {
  await requireCoach();
  const { error } = await (await db()).from("guides").delete().eq("id", id);
  if (error) return fail(error);
  refresh();
  return { ok: "Guide supprimé." };
}

export async function broadcast(_: ActionResult, d: FormData): Promise<ActionResult> {
  await requireCoach();
  const body = text(d, "body");
  if (!body) return { error: "Écris ton message." };
  const supabase = await db();
  const { data, error } = await supabase.from("profiles").select("id").eq("role", "eleve").eq("active", true);
  if (error) return fail(error);
  if (!data.length) return { error: "Tu n'as pas encore d'élève actif." };
  const { error: e2 } = await supabase.from("messages").insert(data.map((p) => ({ student_id: p.id, from_coach: true, body })));
  if (e2) return fail(e2, "Le message n'est pas parti. Réessaie.");
  refresh();
  return { ok: `Message envoyé à ${data.length} élève${data.length > 1 ? "s" : ""}.` };
}

// ───────────── Exercices ─────────────

export async function saveExercise(id: string | null, _: ActionResult, d: FormData): Promise<ActionResult & { exercise?: Exercise }> {
  await requireCoach();
  const row = { name: text(d, "name", 120), muscle: text(d, "muscle", 60), instructions: text(d, "instructions"), video_url: text(d, "video_url", 500), lift: LIFT_KEYS.find((l) => l === d.get("lift")) ?? null };
  if (!row.name) return { error: "Le nom est obligatoire." };
  if (row.video_url && !/^https?:\/\//i.test(row.video_url)) return { error: "Le lien vidéo doit commencer par https://" };
  const table = (await db()).from("exercises");
  const { data, error } = await (id ? table.update(row).eq("id", id) : table.insert(row)).select("*").single();
  if (error) return fail(error);
  refresh();
  return { ok: id ? "Exercice modifié." : "Exercice ajouté.", exercise: data as Exercise };
}

export async function deleteExercise(id: string, _: ActionResult, _d: FormData): Promise<ActionResult> {
  await requireCoach();
  const { error } = await (await db()).from("exercises").delete().eq("id", id);
  if (error) return fail(error, error.code === "23503" ? "Cet exercice est utilisé dans un programme. Retire-le d'abord du programme." : undefined);
  refresh();
  return { ok: "Exercice supprimé." };
}

export async function addBaseExercises(_: ActionResult, _d: FormData): Promise<ActionResult> {
  await requireCoach();
  const { error } = await (await db()).from("exercises").insert(base.map(([name, muscle, instructions]) => ({ name, muscle, instructions, lift: LIFT_KEYS.find((l) => LIFTS[l] === name) ?? null })));
  if (error) return fail(error);
  refresh();
  return { ok: "Exercices ajoutés." };
}

// ───────────── Programmes ─────────────

export async function createProgram(_: ActionResult, d: FormData): Promise<ActionResult> {
  await requireCoach();
  const title = text(d, "title", 160), weeks = Math.min(52, Math.max(1, Number(text(d, "weeks", 3)) || 1));
  if (!title) return { error: "Donne un titre au programme." };
  const supabase = await db();
  const { data, error } = await supabase.from("programs").insert({ title }).select("id").single();
  if (error) return fail(error);
  const { error: e2 } = await supabase.from("program_weeks").insert(Array.from({ length: weeks }, (_, i) => ({ program_id: data.id, position: i + 1 })));
  if (e2) return fail(e2);
  redirect(`/coach/programmes/${data.id}`);
}

export async function saveProgram(tree: unknown): Promise<ActionResult> {
  await requireCoach();
  const { error } = await (await db()).rpc("save_program", { p: tree });
  if (error) return fail(error, "Le programme n'a pas été enregistré. Vérifie le titre et les valeurs (1 à 20 séries, 30 min de repos maximum).");
  refresh();
  return { ok: "Programme enregistré." };
}

export async function copyProgram(id: string, _: ActionResult, d: FormData): Promise<ActionResult> {
  await requireCoach();
  const { data, error } = await (await db()).rpc("copy_program", { p_source: id, p_title: text(d, "title", 160) || "Copie", p_student: null, p_start: null });
  if (error) return fail(error);
  refresh();
  redirect(`/coach/programmes/${data}`);
}

export async function assignProgram(_: ActionResult, d: FormData): Promise<ActionResult> {
  await requireCoach();
  const program = text(d, "program", 36), student = text(d, "student", 36), start = text(d, "start", 10);
  if (!isUuid(program) || !isUuid(student)) return { error: "Choisis un programme et un élève." };
  if (!isDate(start)) return { error: "Choisis une semaine de départ." };
  const supabase = await db();
  const { data: source } = await supabase.from("programs").select("title").eq("id", program).maybeSingle();
  if (!source) return { error: "Programme introuvable." };
  const { data, error } = await supabase.rpc("copy_program", {
    p_source: program, p_title: source.title, p_student: student, p_start: mondayOf(start), p_archive_current: d.get("archive") === "on",
  });
  if (error) return fail(error);
  refresh();
  redirect(`/coach/programmes/${data}`);
}

/** Repose la question « où en es-tu ? » (ask), ou remet simplement les dates prévues par le coach. */
export async function resetPlace(id: string, ask: boolean, _: ActionResult, _d: FormData): Promise<ActionResult> {
  await requireCoach();
  const { error } = await (await db()).from("programs").update(ask ? { placed_at: null } : { shift_days: 0, placed_from: null }).eq("id", id);
  if (error) return fail(error);
  refresh();
  return { ok: ask ? "✓ La question lui sera reposée." : "✓ Tes dates sont remises." };
}

export async function archiveProgram(id: string, archived: boolean, _: ActionResult, _d: FormData): Promise<ActionResult> {
  await requireCoach();
  const { error } = await (await db()).from("programs").update({ archived }).eq("id", id);
  if (error) return fail(error);
  refresh();
  return { ok: archived ? "Programme archivé." : "Programme réactivé." };
}

export async function deleteProgram(id: string, _: ActionResult, _d: FormData): Promise<ActionResult> {
  await requireCoach();
  const { data, error } = await (await db()).from("programs").delete().eq("id", id).select("student_id").maybeSingle();
  if (error) return fail(error);
  refresh();
  redirect(data?.student_id ? `/coach/eleves/${data.student_id}?d=programme` : "/coach/programmes");
}

// ───────────── Personnalisation ─────────────

const percent = (d: FormData, key: string, max: number) => Math.min(max, Math.max(0, Math.round(Number(text(d, key, 3))) || 0));

export async function saveSettings(_: ActionResult, d: FormData): Promise<ActionResult> {
  await requireCoach();
  const app_name = text(d, "app_name", 40), accent = text(d, "accent", 7), timezone = text(d, "timezone", 60);
  let contact = text(d, "contact_url", 300);
  if (!app_name) return { error: "Le nom de l'application est obligatoire." };
  if (!/^#[0-9a-f]{6}$/i.test(accent)) return { error: "Choisis une couleur valide." };
  if (contact && !/^(https?:\/\/|mailto:|tel:)/i.test(contact)) {
    const digits = contact.replace(/[\s.()-]/g, "");
    if (/^\S+@\S+\.\S+$/.test(contact)) contact = `mailto:${contact}`;
    else if (/^\+?\d{8,15}$/.test(digits)) contact = `tel:${digits}`;
    else return { error: "Le contact doit être un lien https://, un email ou un numéro de téléphone." };
  }
  try { new Intl.DateTimeFormat("fr", { timeZone: timezone }); } catch { return { error: "Fuseau horaire inconnu." }; }
  const logo = String(d.get("logo") ?? "");
  // Signature d'un fichier PNG.
  if (logo && logo !== "supprimer" && (!/^iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(logo) || logo.length > 900_000)) return { error: "Ce logo n'est pas utilisable. Essaie une autre image." };
  const { error } = await (await db()).from("app_settings").update({
    app_name, accent, timezone, contact_url: contact, theme: d.get("theme") === "clair" ? "clair" : "sombre",
    tagline: text(d, "tagline", 120), welcome_message: text(d, "welcome_message", 200), rest_day_message: text(d, "rest_day_message", 300),
    finish_message: text(d, "finish_message", 200), privacy_text: text(d, "privacy_text", 10000),
    show_progress: d.has("show_progress"), show_body_weight: d.has("show_body_weight"), show_rpe: d.has("show_rpe"), show_tempo: d.has("show_tempo"),
    show_checkin: d.has("show_checkin"), show_messages: d.has("show_messages"), show_tools: d.has("show_tools"), show_guides: d.has("show_guides"),
    fatigue_up: percent(d, "fatigue_up", 20), fatigue_down: percent(d, "fatigue_down", 40),
    ...(logo ? { logo_png: logo === "supprimer" ? null : logo } : {}), updated_at: new Date().toISOString(),
  }).eq("id", 1);
  if (error) return fail(error);
  refresh();
  return { ok: "Modifications publiées pour tous tes élèves." };
}
