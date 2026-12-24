import { Updates } from "@/components/updates";
import { Photo } from "@/components/background";
import { Shell } from "@/components/shell";
import { countUnread, getBackground } from "@/lib/athlete";
import { getSettings, requireCoach } from "@/lib/session";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await requireCoach(), photo = await getBackground(me.id);
  const s = await getSettings();
  return (
    <><Photo photo={photo} /><Shell settings={s} home="/coach" wide messages={s.show_messages ? { href: "/coach/messages", unread: await countUnread() } : undefined} items={[
      { href: "/coach", label: "Suivi" }, { href: "/coach/eleves", label: "Élèves" }, { href: "/coach/programmes", label: "Programmes" },
      { href: "/coach/exercices", label: "Exercices" }, { href: "/coach/personnalisation", label: "Mon app" },
    ]}>{children}</Shell><Updates user={me.id} role="coach" settings={s.updated_at} /></>
  );
}
