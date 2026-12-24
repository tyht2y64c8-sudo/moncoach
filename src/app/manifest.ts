import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/session";

export const dynamic = "force-dynamic";
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const s = await getSettings();
  const bg = s.theme === "sombre" ? "#09090b" : "#f4f4f5";
  const v = encodeURIComponent(s.updated_at);
  return {
    id: "/", name: s.app_name, short_name: s.app_name, description: s.tagline, lang: "fr",
    start_url: "/", scope: "/", display: "standalone", background_color: bg, theme_color: bg,
    icons: [192, 512].map((n) => ({ src: `/icone/${n}?v=${v}`, sizes: `${n}x${n}`, type: "image/png" })),
  };
}
