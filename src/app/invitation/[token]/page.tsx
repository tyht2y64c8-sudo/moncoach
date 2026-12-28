import type { Metadata } from "next";
import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/form";
import { NewPassword } from "@/components/password";
import { Gate } from "@/components/shell";
import { getProfile, getSettings } from "@/lib/session";
import { admin } from "@/lib/supabase";
import { acceptLink } from "../../actions";

export const metadata: Metadata = { title: "Ton accès", referrer: "no-referrer" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data: link, error } = await admin().from("access_links").select("profiles(email)")
    .eq("token_hash", createHash("sha256").update(token).digest("hex")).is("used_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (error) throw new Error(error.message);
  // Lien déjà utilisé ou expiré : l'élève connecté entre directement, les autres se connectent.
  if (!link) redirect((await getProfile()) ? "/" : "/connexion?lien=1");
  const { email } = link.profiles as unknown as { email: string };
  return (
    <Gate settings={await getSettings()} title="Choisis ton mot de passe">
      <p className="text-mute">Tu l'utiliseras avec ton email pour te connecter. Accepte si ton téléphone propose de l'enregistrer.</p>
      <ActionForm action={acceptLink.bind(null, token)} submit="Accéder à mon espace">
        {/* Avec l'email, le téléphone enregistre l'identifiant complet et le propose ensuite tout seul. */}
        <label className="block"><span className="label">Ton email</span><input type="email" name="username" autoComplete="username" className="field" value={email} readOnly /></label>
        <NewPassword />
      </ActionForm>
    </Gate>
  );
}
