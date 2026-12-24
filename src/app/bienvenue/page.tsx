import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/form";
import { Gate } from "@/components/shell";
import { getSettings, requireStudent } from "@/lib/session";
import { setConsent } from "../actions";

export const metadata: Metadata = { title: "Bienvenue" };
export default async function Page() {
  const profile = await requireStudent({ consent: false });
  return (
    <Gate settings={await getSettings()} title={`Bienvenue ${profile.full_name.split(" ")[0]}`}>
      <div className="space-y-3">
        <p>Pour adapter ton programme, ton coach peut enregistrer tes <strong>blessures ou douleurs</strong>, et tu peux noter ton <strong>poids</strong> et ta <strong>forme du jour</strong> (fatigue, sommeil, articulations). Ce sont des données de santé.</p>
        <p>Acceptes-tu qu'elles soient enregistrées ici et visibles par ton coach ? Tu peux refuser et utiliser le reste de l'application normalement, ou changer d'avis à tout moment dans ton profil.</p>
        <Link className="link" href="/confidentialite">Lire la politique de confidentialité</Link>
      </div>
      <div className="flex flex-wrap gap-3">
        <ActionForm action={setConsent.bind(null, true)} submit="J'accepte" />
        <ActionForm action={setConsent.bind(null, false)} submit="Je refuse" />
      </div>
    </Gate>
  );
}
