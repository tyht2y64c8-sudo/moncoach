import { Shell } from "@/components/shell";
import { countUnread } from "@/lib/athlete";
import { getSettings, requireCoach } from "@/lib/session";
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireCoach();
  const s = await getSettings();
  return (
    <Shell settings={s} home="/coach" wide messages={s.show_messages ? { href: "/coach/messages", unread: await countUnread() } : undefined} items={[
      { href: "/coach", label: "Suivi" }, { href: "/coach/eleves", label: "Élèves" }, { href: "/coach/programmes", label: "Programmes" },
      { href: "/coach/exercices", label: "Exercices" }, { href: "/coach/personnalisation", label: "Mon app" },
    ]}>{children}</Shell>
  );
}
