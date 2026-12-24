import { Shell } from "@/components/shell";
import { countUnread } from "@/lib/athlete";
import { getSettings, requireStudent } from "@/lib/session";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const profile = await requireStudent();
  const s = await getSettings();
  const items = [
    { href: "/eleve", label: "Aujourd'hui" },
    { href: "/eleve/programme", label: "Programme" },
    { href: "/eleve/calendrier", label: "Calendrier" },
    ...(s.show_progress || s.show_body_weight ? [{ href: "/eleve/progres", label: "Progrès" }] : []),
    { href: "/eleve/profil", label: "Profil" },
  ];
  return <Shell settings={s} home="/eleve" items={items} messages={s.show_messages ? { href: "/eleve/messages", unread: await countUnread(profile.id) } : undefined}>{children}</Shell>;
}
