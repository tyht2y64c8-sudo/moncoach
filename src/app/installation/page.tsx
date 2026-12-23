import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm, Field } from "@/components/form";
import { NewPassword } from "@/components/password";
import { Gate } from "@/components/shell";
import { getSettings } from "@/lib/session";
import { admin } from "@/lib/supabase";
import { setup } from "../actions";

export const metadata: Metadata = { title: "Installation" };
export const dynamic = "force-dynamic";
export default async function Page() {
  const { count, error } = await admin().from("profiles").select("id", { count: "exact", head: true }).eq("role", "coach");
  if (error) throw new Error(error.message);
  if (count) redirect("/connexion");
  return (
    <Gate settings={await getSettings()} title="Crée ton compte coach">
      <ActionForm action={setup} submit="Créer mon compte">
        <Field label="Code d'installation" name="code" type="password" autoComplete="off" required hint="La valeur SETUP_CODE choisie à la mise en ligne." />
        <Field label="Ton nom" name="name" autoComplete="name" required />
        <Field label="Email" name="email" type="email" autoComplete="username" required />
        <NewPassword />
      </ActionForm>
    </Gate>
  );
}
