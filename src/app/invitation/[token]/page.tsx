import type { Metadata } from "next";
import { ActionForm } from "@/components/form";
import { NewPassword } from "@/components/password";
import { Gate } from "@/components/shell";
import { getSettings } from "@/lib/session";
import { acceptLink } from "../../actions";

export const metadata: Metadata = { title: "Ton accès", referrer: "no-referrer" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <Gate settings={await getSettings()} title="Choisis ton mot de passe">
      <p className="text-mute">Tu l'utiliseras avec ton email pour te connecter.</p>
      <ActionForm action={acceptLink.bind(null, token)} submit="Accéder à mon espace"><NewPassword /></ActionForm>
    </Gate>
  );
}
