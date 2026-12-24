import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckinCard } from "@/components/checkin";
import { Empty } from "@/components/ui";
import { today } from "@/lib/dates";
import { getSettings, requireStudent } from "@/lib/session";
import { db } from "@/lib/supabase";
import type { Checkin } from "@/lib/types";

export const metadata: Metadata = { title: "Ma forme" };
export default async function Page() {
  const [profile, s] = await Promise.all([requireStudent(), getSettings()]);
  if (!s.show_checkin) notFound();
  if (!profile.health_consent) return <><h1>Ma forme</h1><Empty>Pour noter ta forme, donne d&apos;abord ton accord santé.<br /><Link href="/eleve/profil" className="btn mt-4">Ouvrir mon profil</Link></Empty></>;
  const { data, error } = await (await db()).from("checkins").select("*").eq("student_id", profile.id).eq("day", today(s.timezone)).maybeSingle();
  if (error) throw new Error(error.message);
  return (
    <>
      <div><h1>Ma forme</h1><p className="text-mute">Réponds avant ta séance : ton coach le voit, et l&apos;application te propose d&apos;adapter ton renfo.</p></div>
      <CheckinCard key={JSON.stringify(data)} today={data as Checkin | null} />
    </>
  );
}
