import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Tools } from "@/components/tools";
import { getRecords } from "@/lib/athlete";
import { maxes } from "@/lib/lifts";
import { getSettings, requireStudent } from "@/lib/session";

export const metadata: Metadata = { title: "Outils" };
export default async function Page() {
  const [profile, s] = await Promise.all([requireStudent(), getSettings()]);
  if (!s.show_tools) notFound();
  return <><h1>Outils</h1><Tools best={maxes(await getRecords(profile.id))} /></>;
}
