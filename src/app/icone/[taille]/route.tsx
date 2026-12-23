import { ImageResponse } from "next/og";
import { themeVars } from "@/lib/theme";
import { admin } from "@/lib/supabase";

/** Icône de l'app : le logo du coach, sinon l'initiale sur sa couleur. */
export async function GET(_: Request, { params }: { params: Promise<{ taille: string }> }) {
  const size = Number((await params).taille);
  if (![180, 192, 512].includes(size)) return new Response("Introuvable", { status: 404 });
  const { data, error } = await admin().from("app_settings").select("app_name, accent, theme, logo_png").single();
  if (error) return new Response("Indisponible", { status: 503 });
  const colors = themeVars(data.accent, data.theme) as Record<string, string>;
  return new ImageResponse(
    data.logo_png
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={`data:image/png;base64,${data.logo_png}`} width={size} height={size} alt="" />
      : <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: data.accent, color: colors["--on-accent"], fontSize: size * 0.6, fontWeight: 700 }}>
          {[...data.app_name][0].toUpperCase()}
        </div>,
    { width: size, height: size, headers: { "cache-control": "public, max-age=3600" } },
  );
}
