import { getProfile } from "@/lib/session";
import { db } from "@/lib/supabase";

/** Photo de fond de la personne connectée. Personne d'autre ne peut la demander. */
export async function GET() {
  const me = await getProfile();
  if (!me?.active) return new Response(null, { status: 403 });
  const { data } = await (await db()).from("backgrounds").select("image").eq("student_id", me.id).maybeSingle();
  if (!data) return new Response(null, { status: 404 });
  // Fond fourni avec l'application, au lieu d'une photo envoyée.
  if (data.image === "tempete-rouge") return new Response(null, { status: 302, headers: { location: "/fonds/tempete-rouge.jpg", "cache-control": "private, max-age=604800" } });
  return new Response(Buffer.from(data.image, "base64"), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=604800" } });
}
