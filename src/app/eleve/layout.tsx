import { LevelUp } from "@/components/level-up";
import { maxes } from "@/lib/lifts";
import { Updates } from "@/components/updates";
import { programStamp } from "@/lib/program-stamp";
import { Photo } from "@/components/background";
import { Shell } from "@/components/shell";
import { countUnread, getBackground, getRecords, getWeightClass } from "@/lib/athlete";
import { getSettings, requireStudent } from "@/lib/session";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const profile = await requireStudent();
  const [s, photo, stamp, records, weightClass] = await Promise.all([getSettings(), getBackground(profile.id), programStamp(profile.id), getRecords(profile.id), getWeightClass(profile.id)]);
  const items = [
    { href: "/eleve", label: "Aujourd'hui" },
    { href: "/eleve/programme", label: "Programme" },
    { href: "/eleve/calendrier", label: "Calendrier" },
    ...(s.show_progress || s.show_body_weight ? [{ href: "/eleve/progres", label: "Progrès" }] : []),
    { href: "/eleve/profil", label: "Profil" },
  ];
  return <><Photo photo={photo} /><Shell settings={s} home="/eleve" items={items} messages={s.show_messages ? { href: "/eleve/messages", unread: await countUnread(profile.id) } : undefined}>{children}</Shell><Updates user={profile.id} role="eleve" settings={s.updated_at} program={stamp} /><LevelUp user={profile.id} name={profile.full_name} app={s.app_name} best={maxes(records)} weightClass={weightClass} /></>;
}
