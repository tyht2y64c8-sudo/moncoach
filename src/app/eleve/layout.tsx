import { Shell } from "@/components/shell";
import { countUnread, getBackground } from "@/lib/athlete";
import { getSettings, requireStudent } from "@/lib/session";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const profile = await requireStudent();
  const [s, photo] = await Promise.all([getSettings(), getBackground(profile.id)]);
  const items = [
    { href: "/eleve", label: "Aujourd'hui" },
    { href: "/eleve/programme", label: "Programme" },
    { href: "/eleve/calendrier", label: "Calendrier" },
    ...(s.show_progress || s.show_body_weight ? [{ href: "/eleve/progres", label: "Progrès" }] : []),
    { href: "/eleve/profil", label: "Profil" },
  ];
  return <>{photo && <div aria-hidden className="photo" style={{ backgroundImage: `url("${photo.src}")`, "--dim": photo.veil / 100 } as React.CSSProperties} />}<Shell settings={s} home="/eleve" items={items} messages={s.show_messages ? { href: "/eleve/messages", unread: await countUnread(profile.id) } : undefined}>{children}</Shell></>;
}
