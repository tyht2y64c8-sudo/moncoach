import { Shell } from "@/components/shell";
import { getSettings, requireStudent } from "@/lib/session";
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireStudent();
  const s = await getSettings();
  const items = [
    { href: "/eleve", label: "Aujourd'hui" },
    { href: "/eleve/programme", label: "Programme" },
    { href: "/eleve/calendrier", label: "Calendrier" },
    ...(s.show_progress || s.show_body_weight ? [{ href: "/eleve/progres", label: "Progrès" }] : []),
    { href: "/eleve/profil", label: "Profil" },
  ];
  return <Shell settings={s} home="/eleve" items={items}>{children}</Shell>;
}
