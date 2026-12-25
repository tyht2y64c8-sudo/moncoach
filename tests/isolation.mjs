// Vérifie, contre une vraie base, qu'un élève n'accède jamais aux données d'un autre.
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
process.loadEnvFile(process.env.ENV_FILE ?? ".env.test.local");
const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: pub, SUPABASE_SECRET_KEY: secret } = process.env;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const as = async (email) => { const c = createClient(url, pub, opts); const { data, error } = await c.auth.signInWithPassword({ email, password: "demo-locale-123" }); assert.ifError(error); return { c, id: data.user.id }; };
const root = createClient(url, secret, opts), anon = createClient(url, pub, opts);
const [coach, lea, karim] = await Promise.all(["coach@demo.test", "lea@demo.test", "karim@demo.test"].map(as));
let n = 0; const check = async (name, fn) => { await fn(); n++; console.log("  ✓", name); };
const none = async (q, m) => { const { data, error } = await q; assert.ok(error || !data?.length, `${m} : ${JSON.stringify(data)}`); };
const good = async (q) => { const { data, error } = await q; assert.ifError(error && new Error(error.message)); return data; };
const TABLES = ["profiles", "student_details", "coach_notes", "access_links", "exercises", "programs", "program_weeks", "workouts", "workout_exercises", "workout_logs", "set_logs", "body_weights", "events", "records", "goals", "attempts", "checkins", "messages", "guides", "backgrounds", "preferences"];

const leaWorkouts = await good(root.from("workouts").select("id, workout_exercises(id), program_weeks!inner(id, programs!inner(id, student_id))").eq("program_weeks.programs.student_id", lea.id));
const leaIds = { workouts: leaWorkouts.map((w) => w.id), program_weeks: leaWorkouts.map((w) => w.program_weeks.id), programs: [leaWorkouts[0].program_weeks.programs.id], workout_exercises: leaWorkouts.flatMap((w) => w.workout_exercises.map((e) => e.id)) };
const leaLog = (await good(root.from("workout_logs").select("id, workout_id").eq("student_id", lea.id)))[0];
await good(root.from("access_links").insert({ user_id: lea.id, token_hash: "x", expires_at: new Date().toISOString() }));

await good(coach.c.from("events").insert({ student_id: lea.id, title: "Régional", starts_on: "2027-03-06", ends_on: "2027-03-07", location: "Lyon" }));
await good(lea.c.from("backgrounds").insert({ student_id: lea.id, image: "/9j/test" }));
await good(lea.c.from("preferences").insert({ user_id: lea.id, ink: "#7cc0ff" }));
const leaEvent = (await good(root.from("events").select("id").eq("student_id", lea.id)))[0].id;
await good(coach.c.from("records").insert({ student_id: lea.id, lift: "squat", kg: 100 }));
await good(coach.c.from("goals").insert({ student_id: lea.id, lift: "squat", kg: 120 }));
await good(coach.c.from("guides").insert([{ title: "Public", published: true }, { title: "Brouillon", published: false }]));
await good(coach.c.from("messages").insert({ student_id: lea.id, from_coach: true, body: "Bien joué", log_id: leaLog.id }));
await good(lea.c.from("attempts").insert({ event_id: leaEvent, lift: "squat", n: 1, kg: 90 }));
await good(lea.c.from("checkins").insert({ student_id: lea.id, day: "2026-01-02", fatigue: 1, sleep: 3, joints: 1 }));
await good(lea.c.from("messages").insert({ student_id: lea.id, from_coach: false, body: "Merci", log_id: leaLog.id }));

await check("toutes les tables ont la sécurité RLS et contiennent des données", async () => { for (const t of TABLES) assert.ok((await good(root.from(t).select("*").limit(1))).length, t); });
await check("un visiteur non connecté ne lit que l'apparence", async () => { for (const t of TABLES) await none(anon.from(t).select("*"), t); assert.equal((await good(anon.from("app_settings").select("app_name"))).length, 1); });
await check("Léa lit ses propres données", async () => { for (const t of ["programs", "workouts", "workout_logs", "set_logs", "body_weights", "exercises", "events", "records", "goals", "attempts", "checkins", "messages", "guides"]) assert.ok((await good(lea.c.from(t).select("*"))).length, t); });
await check("Karim ne lit rien de Léa", async () => {
  await none(karim.c.from("profiles").select("*").neq("id", karim.id), "profiles");
  for (const t of ["student_details", "workout_logs", "body_weights", "programs", "events", "records", "goals", "checkins", "messages", "backgrounds"]) await none(karim.c.from(t).select("*").eq("student_id", lea.id), t);
  for (const [t, ids] of Object.entries(leaIds)) await none(karim.c.from(t).select("*").in("id", ids), t);
  await none(karim.c.from("set_logs").select("*").eq("log_id", leaLog.id), "set_logs");
  await none(karim.c.from("attempts").select("*").eq("event_id", leaEvent), "attempts");
});
await check("un élève ne voit ni les notes privées, ni les liens d'accès, ni les modèles", async () => { for (const s of [lea, karim]) { await none(s.c.from("coach_notes").select("*"), "notes"); await none(s.c.from("access_links").select("*"), "liens"); await none(s.c.from("programs").select("*").is("student_id", null), "modèles"); } });
await check("Karim ne peut pas écrire chez Léa", async () => {
  await none(karim.c.rpc("save_workout_log", { p_workout: leaLog.workout_id, p_date: "2026-01-01", p_finished: true, p_feeling: 1, p_comment: "x", p_sets: [] }), "rpc");
  await none(karim.c.from("workout_logs").update({ comment: "piraté" }).eq("id", leaLog.id).select(), "update log");
  await none(karim.c.from("workout_logs").insert({ student_id: lea.id, workout_id: leaLog.workout_id, performed_on: "2026-01-01" }).select(), "insert log");
  await none(karim.c.from("set_logs").insert({ log_id: leaLog.id, workout_exercise_id: leaIds.workout_exercises[0], set_number: 9 }).select(), "insert set");
  await none(karim.c.from("body_weights").insert({ student_id: lea.id, measured_on: "2026-01-01", kg: 60 }).select(), "poids");
  for (const s of [karim, lea]) { await none(s.c.from("events").insert({ student_id: s.id, title: "x", starts_on: "2027-01-01" }).select(), "ajout date"); await none(s.c.from("events").update({ title: "x" }).eq("student_id", lea.id).select(), "modif date"); await none(s.c.from("events").delete().eq("student_id", lea.id).select(), "suppr date"); }
  await none(karim.c.from("body_weights").delete().eq("student_id", lea.id).select(), "suppression");
});
await check("records, feuille de match, forme et messages : chacun chez soi", async () => {
  const k = karim.c, t = (n) => k.from(n);
  await none(t("records").insert({ student_id: lea.id, lift: "dips", kg: 1 }).select(), "record");
  await none(t("records").delete().eq("student_id", lea.id).select(), "suppr record");
  await none(t("attempts").insert({ event_id: leaEvent, lift: "dips", n: 1, kg: 1 }).select(), "essai");
  await none(t("attempts").update({ kg: 1 }).eq("event_id", leaEvent).select(), "modif essai");
  await none(t("checkins").insert({ student_id: lea.id, day: "2026-01-03", fatigue: 1, sleep: 1, joints: 1 }).select(), "forme");
  await none(t("checkins").update({ student_id: lea.id }).eq("student_id", karim.id).select(), "forme déplacée");
  await none(t("backgrounds").insert({ student_id: lea.id, image: "/9j/x" }).select(), "photo");
  await none(t("backgrounds").update({ image: "/9j/x" }).eq("student_id", lea.id).select(), "modif photo");
  await none(t("backgrounds").delete().eq("student_id", lea.id).select(), "suppr photo");
  await none(coach.c.from("backgrounds").select("*"), "photo vue par le coach");
  await none(t("preferences").select("*"), "couleur d'un autre");
  await none(t("preferences").upsert({ user_id: lea.id, ink: "#000000" }).select(), "couleur d'un autre remplacée");
  await none(t("preferences").delete().eq("user_id", lea.id).select(), "couleur d'un autre supprimée");
  await none(coach.c.from("backgrounds").upsert({ student_id: lea.id, image: "/9j/x" }).select(), "photo remplacée par le coach");
  await none(coach.c.from("backgrounds").delete().eq("student_id", lea.id).select(), "photo supprimée par le coach");
  assert.equal((await good(coach.c.from("backgrounds").insert({ student_id: coach.id, image: "/9j/coach" }).select("image"))).length, 1);
  await none(t("backgrounds").select("*"), "photo du coach vue par un élève");
  await none(t("messages").insert({ student_id: lea.id, from_coach: false, body: "x" }).select(), "message");
  await none(t("messages").insert({ student_id: karim.id, from_coach: false, body: "x", log_id: leaLog.id }).select(), "message lié à une séance étrangère");
  await none(t("messages").update({ read_at: "2026-01-01" }).eq("student_id", lea.id).select(), "lu");
});
await check("un élève ne se fait pas passer pour le coach et ne modifie rien qui lui appartient", async () => {
  await none(lea.c.from("messages").insert({ student_id: lea.id, from_coach: true, body: "x" }).select(), "faux message coach");
  await none(lea.c.from("messages").update({ body: "x" }).eq("student_id", lea.id).select(), "texte modifié");
  await none(lea.c.from("messages").delete().eq("student_id", lea.id).select(), "message supprimé");
  await none(lea.c.from("goals").update({ kg: 1 }).eq("student_id", lea.id).select(), "objectif");
  await none(lea.c.from("guides").insert({ title: "x" }).select(), "guide");
  await none(lea.c.from("guides").select("*").eq("published", false), "guide masqué");
  await none(coach.c.from("messages").insert({ student_id: lea.id, from_coach: false, body: "x" }).select(), "faux message élève");
  assert.ok((await good(lea.c.from("messages").update({ read_at: new Date().toISOString() }).eq("from_coach", true).select())).length, "marquer comme lu");
});
await check("un élève ne peut ni devenir coach, ni modifier son programme ou l'app", async () => {
  await none(karim.c.from("profiles").update({ role: "coach" }).eq("id", karim.id).select(), "role");
  await none(karim.c.from("profiles").update({ full_name: "x" }).eq("id", karim.id).select(), "nom");
  await none(karim.c.from("workouts").update({ title: "x" }).neq("title", "").select(), "workouts");
  await none(karim.c.from("exercises").delete().neq("name", "").select(), "exercises");
  await none(karim.c.from("app_settings").update({ app_name: "x" }).eq("id", 1).select(), "settings");
  await none(karim.c.rpc("save_program", { p: { id: leaIds.programs[0], title: "x", weeks: [] } }), "save_program");
  await none(karim.c.rpc("copy_program", { p_source: leaIds.programs[0], p_title: "x", p_student: karim.id, p_start: "2026-01-05" }), "copy_program");
  assert.equal((await good(root.from("workouts").select("id").eq("title", "x"))).length, 0);
});
await check("un élève cale son programme, et seulement le sien", async () => {
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), place = (s, on, w = leaIds.workouts[0]) => s.c.rpc("place_program", { p_program: leaIds.programs[0], p_workout: w, p_on: on });
  const read = async () => (await good(root.from("programs").select("shift_days, placed_from, placed_at, start_date").eq("id", leaIds.programs[0])))[0], refused = async (q, m) => assert.ok((await q).error, m);
  await refused(place(karim, day(0)), "par Karim"); await refused(place({ c: anon }, day(0)), "sans compte"); await refused(place(lea, day(200)), "trop loin"); await refused(place(lea, day(0), crypto.randomUUID()), "séance inconnue");
  const before = await read(); assert.equal(before.placed_at, null);
  await none(lea.c.from("programs").update({ shift_days: 9 }).eq("id", leaIds.programs[0]).select(), "modification directe");
  const { error } = await place(lea, day(1)); assert.ifError(error); assert.equal((await read()).placed_from, day(1)); assert.ok((await read()).placed_at);
  const other = new Date(Date.parse(before.start_date) + 7 * 864e5).toISOString().slice(0, 10);
  await good(coach.c.from("programs").update({ start_date: other }).eq("id", leaIds.programs[0])); const after = await read(); assert.deepEqual([after.shift_days, after.placed_from], [0, null]);
  await good(coach.c.from("programs").update({ start_date: before.start_date }).eq("id", leaIds.programs[0]));
});
await check("même le coach ne peut pas changer un rôle", async () => none(coach.c.from("profiles").update({ role: "coach" }).eq("id", lea.id).select(), "role"));
await check("une personne inscrite sans invitation ne voit rien", async () => {
  const c = createClient(url, pub, opts); await good(c.auth.signUp({ email: "intrus@demo.test", password: "intrus-12345" }));
  for (const t of TABLES) await none(c.from(t).select("*"), t);
});
await check("les identifiants d'un autre programme sont refusés dans l'éditeur", async () => {
  const tpl = (await good(coach.c.from("programs").select("id").is("student_id", null)))[0].id;
  await none(coach.c.rpc("save_program", { p: { id: tpl, title: "x", weeks: [{ id: leaIds.program_weeks[0], workouts: [] }] } }), "semaine étrangère");
  assert.equal((await good(root.from("workouts").select("id").in("id", leaIds.workouts))).length, leaIds.workouts.length);
});
await check("retirer son accord santé efface blessures et poids, et bloque la saisie", async () => {
  await good(lea.c.rpc("set_health_consent", { p_ok: false }));
  assert.equal((await good(root.from("body_weights").select("id").eq("student_id", lea.id))).length, 0);
  assert.equal((await good(root.from("student_details").select("injuries").eq("student_id", lea.id)))[0].injuries, "");
  await none(lea.c.from("body_weights").insert({ student_id: lea.id, measured_on: "2026-01-01", kg: 60 }).select(), "poids");
  assert.equal((await good(root.from("checkins").select("day").eq("student_id", lea.id))).length, 0);
  await none(lea.c.from("checkins").insert({ student_id: lea.id, day: "2026-01-04", fatigue: 1, sleep: 1, joints: 1 }).select(), "forme");
  await none(coach.c.from("student_details").update({ injuries: "genou" }).eq("student_id", lea.id).select(), "blessures");
});
await check("supprimer un programme conserve l'historique", async () => {
  const before = (await good(lea.c.from("set_logs").select("id"))).length;
  await good(coach.c.from("programs").delete().eq("id", leaIds.programs[0]));
  assert.equal((await good(lea.c.from("set_logs").select("id"))).length, before);
});
await check("un accès désactivé coupe tout immédiatement", async () => {
  await good(coach.c.from("profiles").update({ active: false }).eq("id", lea.id));
  for (const t of TABLES.filter((t) => t !== "profiles")) await none(lea.c.from(t).select("*"), t);
});
await check("supprimer un élève efface toutes ses données", async () => {
  const { error } = await root.auth.admin.deleteUser(lea.id); assert.ifError(error);
  assert.equal((await good(root.from("profiles").select("id").eq("id", lea.id))).length, 0);
  for (const t of ["student_details", "coach_notes", "programs", "workout_logs", "body_weights", "events", "records", "goals", "checkins", "messages", "backgrounds"]) assert.equal((await good(root.from(t).select("*").eq("student_id", lea.id))).length, 0, t);
  assert.equal((await good(root.from("preferences").select("user_id").eq("user_id", lea.id))).length, 0, "preferences");
});
console.log(`${n} vérifications d'isolation réussies`);
