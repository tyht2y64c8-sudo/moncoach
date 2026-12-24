import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Thread } from "@/components/thread";
import { getMessages } from "@/lib/athlete";
import { getSettings, requireStudent } from "@/lib/session";

export const metadata: Metadata = { title: "Messages" };
export default async function Page() {
  const [profile, s] = await Promise.all([requireStudent(), getSettings()]);
  if (!s.show_messages) notFound();
  return <><h1>Mon coach</h1><Thread student={profile.id} coach={false} messages={await getMessages(profile.id)} timezone={s.timezone} /></>;
}
