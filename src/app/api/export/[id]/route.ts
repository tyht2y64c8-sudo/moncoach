import { isUuid } from "@/lib/actions-util";
import { getProfile } from "@/lib/session";
import { db } from "@/lib/supabase";

/** Export RGPD. Les règles RLS garantissent qu'un élève n'exporte que ses données. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getProfile();
  if (!me || !me.active || !isUuid(id) || (me.role !== "coach" && me.id !== id)) return new Response("Accès refusé", { status: 403 });
  const supabase = await db();
  const all = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).eq("role", "eleve").maybeSingle(),
    supabase.from("student_details").select("*").eq("student_id", id).maybeSingle(),
    supabase.from("programs").select("*, program_weeks(*, workouts(*, workout_exercises(*, exercises(name))))").eq("student_id", id),
    supabase.from("workout_logs").select("*, set_logs(*)").eq("student_id", id).order("performed_on").limit(1000),
    supabase.from("body_weights").select("measured_on, kg").eq("student_id", id).order("measured_on").limit(1000),
    supabase.from("events").select("kind, title, starts_on, ends_on, location, notes, attempts(lift, n, kg, good)").eq("student_id", id).order("starts_on"),
    supabase.from("records").select("lift, kg, achieved_on, note").eq("student_id", id),
    supabase.from("goals").select("lift, kg").eq("student_id", id),
    supabase.from("checkins").select("day, fatigue, sleep, joints, note").eq("student_id", id).order("day").limit(1000),
    supabase.from("messages").select("from_coach, body, created_at").eq("student_id", id).order("created_at").limit(1000),
    // Photo de fond en base64 : vide si c'est le coach qui exporte, elle reste privée.
    supabase.from("backgrounds").select("image, updated_at").eq("student_id", id).maybeSingle(),
    supabase.from("preferences").select("ink").eq("user_id", id).maybeSingle(),
    ...(me.role === "coach" ? [supabase.from("coach_notes").select("body, updated_at").eq("student_id", id).maybeSingle()] : []),
  ]);
  if (all.some((r) => r.error)) return new Response("Export impossible, réessaie.", { status: 500 });
  const [profil, fiche, programmes, seances, poids, calendrier, records, objectifs, forme, messages, photo_de_fond, preferences, notes_coach] = all.map((r) => r.data);
  if (!profil) return new Response("Élève introuvable", { status: 404 });
  return new Response(JSON.stringify({ profil, fiche, programmes, seances, poids, calendrier, records, objectifs, forme, messages, photo_de_fond, preferences, notes_coach }, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": 'attachment; filename="donnees-eleve.json"', "cache-control": "no-store" },
  });
}
