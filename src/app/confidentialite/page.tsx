import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/session";
export const metadata: Metadata = { title: "Confidentialité" };
export default async function Page() {
  const s = await getSettings();
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-10 leading-relaxed">
      <h1>Confidentialité</h1>
      {s.privacy_text && <p className="whitespace-pre-line">{s.privacy_text}</p>}
      <p><strong>Données enregistrées :</strong> nom, email, objectif, niveau, programmes, calendrier et compétitions, séances réalisées, records, objectifs, messages échangés, couleur de texte choisie, photo de fond si tu en choisis une (visible par toi seul dans l'application), commentaires et notes de suivi du coach. Avec ton accord : blessures, poids et forme du jour (fatigue, sommeil, articulations).</p>
      <p><strong>Utilisation :</strong> uniquement ton suivi sportif. Seuls toi et ton coach y accédez dans l'application.</p>
      <p><strong>Conservation :</strong> tant que ton suivi est actif, ou jusqu'à ta demande de suppression.</p>
      <p><strong>Tes droits :</strong> tu peux télécharger tes données depuis ton profil, retirer ton accord santé, et demander à ton coach de corriger ou supprimer ton compte. Tu peux aussi saisir la CNIL.</p>
      <p><strong>Cookies :</strong> uniquement ceux nécessaires à ta connexion.</p>
      <Link href="/" className="link">Retour</Link>
    </main>
  );
}
