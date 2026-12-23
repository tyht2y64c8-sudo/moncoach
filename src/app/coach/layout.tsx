import { Shell } from "@/components/shell";
import { getSettings, requireCoach } from "@/lib/session";
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireCoach();
  return (
    <Shell settings={await getSettings()} home="/coach" wide items={[
      { href: "/coach", label: "Suivi" }, { href: "/coach/eleves", label: "Élèves" }, { href: "/coach/programmes", label: "Programmes" },
      { href: "/coach/exercices", label: "Exercices" }, { href: "/coach/personnalisation", label: "Mon app" },
    ]}>{children}</Shell>
  );
}
