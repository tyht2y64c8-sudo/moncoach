import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm, Field } from "@/components/form";
import { Gate } from "@/components/shell";
import { getProfile, getSettings } from "@/lib/session";
import { login } from "../actions";

export const metadata: Metadata = { title: "Connexion" };
export default async function Page({ searchParams }: { searchParams: Promise<{ lien?: string }> }) {
  if (await getProfile()) redirect("/");
  return (
    <Gate settings={await getSettings()} title="Connexion">
      {(await searchParams).lien && <p role="status">Ce lien a déjà servi ou a expiré. Si tu as déjà choisi ton mot de passe, connecte-toi ici : tu resteras connecté.</p>}
      <ActionForm action={login} submit="Se connecter">
        <Field label="Email" name="email" type="email" autoComplete="username" required />
        <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" required />
      </ActionForm>
      <p className="text-sm text-mute">Mot de passe oublié ? Demande un nouveau lien d'accès à ton coach.</p>
      <Link href="/confidentialite" className="text-sm text-mute underline">Confidentialité</Link>
    </Gate>
  );
}
