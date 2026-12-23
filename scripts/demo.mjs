// Données de démo : 1 coach, 2 élèves, 1 modèle assigné. Uniquement sur une base vide.
// Usage : npm run demo            (lit .env.local)
//         ENV_FILE=.env.test.local npm run demo
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(process.env.ENV_FILE ?? ".env.local");
const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret, SUPABASE_PUBLISHABLE_KEY: pub } = process.env;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const root = createClient(url, secret, opts);
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

if (ok(await root.from("profiles").select("id").limit(1)).length) { console.error("Cette base contient déjà des comptes : démo annulée."); process.exit(1); }
const password = process.env.DEMO_PASSWORD ?? randomBytes(9).toString("base64url");
const user = async (role, full_name, email, extra = {}) => {
  const { user } = ok(await root.auth.admin.createUser({ email, password, email_confirm: true }));
  ok(await root.from("profiles").insert({ id: user.id, role, full_name, email, ...extra }));
  const client = createClient(url, pub, opts);
  ok(await client.auth.signInWithPassword({ email, password }));
  return { id: user.id, client };
};
const coach = await user("coach", "Coach Démo", "coach@demo.test");
const consent = { health_consent: true, health_consent_at: new Date().toISOString() };
const lea = await user("eleve", "Léa Démo", "lea@demo.test", consent);
const karim = await user("eleve", "Karim Démo", "karim@demo.test", consent);
ok(await coach.client.from("student_details").insert([
  { student_id: lea.id, objective: "Prendre de la force", level: "Intermédiaire", injuries: "Épaule droite sensible" },
  { student_id: karim.id, objective: "Perdre 5 kg", level: "Débutant", injuries: "" },
]));
ok(await coach.client.from("coach_notes").insert({ student_id: lea.id, body: "Surveiller la technique au squat." }));

const base = JSON.parse(readFileSync(new URL("../src/lib/exercices-base.json", import.meta.url)));
const exercises = ok(await coach.client.from("exercises").insert(base.map(([name, muscle, instructions]) => ({ name, muscle, instructions }))).select("id, name"));
const ex = (name) => exercises.find((e) => e.name === name).id;
const uid = () => crypto.randomUUID();
const plan = [
  ["Bas du corps", 1, [["Squat", 4, "6-8", 60], ["Soulevé de terre roumain", 3, "10", 50], ["Mollets debout", 3, "15", 40]]],
  ["Haut du corps", 3, [["Développé couché", 4, "8", 45], ["Rowing barre", 4, "10", 40], ["Élévation latérale", 3, "15", 8]]],
  ["Corps entier", 5, [["Hip thrust", 4, "10", 70], ["Tirage vertical", 3, "10", 45], ["Planche", 3, "45 s", null]]],
];
const { id } = ok(await coach.client.from("programs").insert({ title: "Force, 3 jours" }).select("id").single());
ok(await coach.client.rpc("save_program", { p: { id, title: "Force, 3 jours", description: "Quatre semaines pour progresser sur les mouvements de base.",
  weeks: [0, 1, 2, 3].map((w) => ({ id: uid(), note: w === 3 ? "Semaine légère : garde de la marge." : "", workouts: plan.map(([title, day, list]) => ({ id: uid(), title, day, notes: "",
    exercises: list.map(([name, sets, reps, kg]) => ({ id: uid(), exercise_id: ex(name), sets, reps, load: kg ? `${kg + w * 2.5} kg` : "", rpe: "8", rest_seconds: 90, tempo: "", comment: "" })) })) })) } }));

const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const back = (new Date().getUTCDay() + 6) % 7;
for (const [s, weeksAgo] of [[lea, 2], [karim, 0]]) ok(await coach.client.rpc("copy_program", { p_source: id, p_title: "Force, 3 jours", p_student: s.id, p_start: day(-back - weeksAgo * 7) }));

// Deux semaines d'historique pour Léa.
const [mine] = ok(await lea.client.from("programs").select("start_date, program_weeks(position, workouts(id, day, workout_exercises(id, sets, reps, load)))"));
for (const w of mine.program_weeks.filter((x) => x.position <= 2)) for (const s of w.workouts) {
  if (w.position === 2 && s.day === 5) continue; // une séance manquée
  const date = new Date(Date.parse(mine.start_date) + ((w.position - 1) * 7 + s.day - 1) * 86400000).toISOString().slice(0, 10);
  ok(await lea.client.rpc("save_workout_log", { p_workout: s.id, p_date: date, p_finished: true, p_feeling: 4, p_comment: s.day === 1 ? "Bonnes sensations, dernière série difficile." : "",
    p_sets: s.workout_exercises.flatMap((e) => Array.from({ length: e.sets }, (_, i) => ({ we: e.id, n: i + 1, reps: parseInt(e.reps) || 10, kg: parseFloat(e.load) || null, done: true }))) }));
}
ok(await lea.client.from("body_weights").insert([-14, -10, -7, -3].map((n, i) => ({ student_id: lea.id, measured_on: day(n), kg: 63 - i * 0.3 }))));
console.log(`Démo prête. Comptes : coach@demo.test, lea@demo.test, karim@demo.test\nMot de passe : ${password}`);
