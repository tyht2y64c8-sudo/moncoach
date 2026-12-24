import { LATEST } from "@/lib/nouveautes";
import { getProfile, getSettings } from "@/lib/session";
import { programStamp } from "@/lib/program-stamp";

/** Ce qui est en ligne en ce moment, pour prévenir une application restée ouverte. */
export async function GET() {
  const me = await getProfile();
  if (!me?.active) return new Response(null, { status: 403 });
  const [s, program] = await Promise.all([getSettings(), me.role === "eleve" ? programStamp(me.id) : 0]);
  return Response.json({ app: LATEST, settings: s.updated_at, program }, { headers: { "cache-control": "no-store" } });
}
