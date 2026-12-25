import type { Metadata, Viewport } from "next";
import { getInk, getPhotoColors, getSettings } from "@/lib/session";
import { themeVars } from "@/lib/theme";
import { Depth } from "@/components/depth";
import { RegisterWorker } from "@/components/register-worker";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const v = encodeURIComponent(s.updated_at);
  return {
    title: { default: s.app_name, template: `%s · ${s.app_name}` },
    description: s.tagline,
    icons: { icon: `/icone/192?v=${v}`, apple: `/icone/180?v=${v}` },
    appleWebApp: { capable: true, title: s.app_name, statusBarStyle: s.theme === "sombre" ? "black" : "default" },
    robots: { index: false },
  };
}
export async function generateViewport(): Promise<Viewport> {
  const s = await getSettings();
  return { themeColor: s.theme === "sombre" ? "#09090b" : "#f4f4f5", viewportFit: "cover" };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [s, ink, colors] = await Promise.all([getSettings(), getInk(), getPhotoColors()]);
  return (
    <html lang="fr" data-theme={s.theme} style={themeVars(colors?.[0] ?? s.accent, s.theme, ink, colors?.[1])}>
      <body><div className="decor" aria-hidden />{children}<Depth /><RegisterWorker /></body>
    </html>
  );
}
