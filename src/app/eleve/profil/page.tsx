import type { Metadata } from "next";
import Link from "next/link";
import { changePassword, setConsent } from "@/app/actions";
import { AthleteCard } from "@/components/athlete";
import { BackgroundPicker } from "@/components/background";
import { ActionForm, Field } from "@/components/form";
import { DepthSettings } from "@/components/depth";
import { InkPicker } from "@/components/ink-picker";
import { Logout } from "@/components/logout";
import { NewPassword } from "@/components/password";
import { getBackground, getRecords, getWeightClass } from "@/lib/athlete";
import { maxes } from "@/lib/lifts";
import { getInk, requireStudent } from "@/lib/session";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "Mon profil" };
export default async function Page() {
  const profile = await requireStudent();
  const { data: d } = await (await db()).from("student_details").select("objective, level, injuries, nickname").eq("student_id", profile.id).maybeSingle();
  const photo = await getBackground(profile.id);
  const rows = [["Email", profile.email], ["Objectif", d?.objective], ["Niveau", d?.level], ["Blessures", d?.injuries]].filter(([, v]) => v);
  return (
    <>
      <h1 className="sr-only">Mon profil</h1>
      <AthleteCard name={profile.full_name} nickname={d?.nickname} weightClass={await getWeightClass(profile.id)} best={maxes(await getRecords(profile.id))} />
      <dl className="card divide-y divide-line">
        {rows.map(([k, v]) => <div key={k} className="py-2 first:pt-0 last:pb-0"><dt className="text-sm text-mute">{k}</dt><dd className="whitespace-pre-line break-words">{v}</dd></div>)}
      </dl>
      <section className="card space-y-4"><h2>Couleur du texte</h2><InkPicker ink={await getInk()} /></section>
      <section className="card space-y-4"><h2>Ma photo de fond</h2><BackgroundPicker src={photo?.src ?? null} veil={photo?.veil ?? 65} colors={photo?.colors} /></section>
      <section className="card space-y-3"><h2>Effets 4D</h2><DepthSettings /></section>
      <section className="card space-y-2">
        <h2>Installer l'application</h2>
        <p><strong>iPhone :</strong> dans Safari, touche Partager, puis « Sur l'écran d'accueil ».</p>
        <p><strong>Android :</strong> dans Chrome, ouvre le menu ⋮, puis « Installer l'application ».</p>
      </section>
      <section className="card space-y-4">
        <h2>Mes données</h2>
        <p>Données de santé (blessures, poids, forme du jour) : <strong>{profile.health_consent ? "acceptées" : "refusées"}</strong></p>
        {profile.health_consent
          ? <ActionForm action={setConsent.bind(null, false)} submit="Retirer mon accord" danger confirm="Tes blessures, ton historique de poids et ta forme du jour seront effacés définitivement. Continuer ?" />
          : <ActionForm action={setConsent.bind(null, true)} submit="Donner mon accord" />}
        <a className="btn-2" href={`/api/export/${profile.id}`}>Télécharger mes données</a>
        <p><Link className="link" href="/confidentialite">Politique de confidentialité</Link></p>
      </section>
      <details className="card"><summary className="font-semibold">Changer mon mot de passe</summary>
        <div className="mt-4"><ActionForm action={changePassword} submit="Modifier" reset>
          <Field label="Mot de passe actuel" name="current" type="password" autoComplete="current-password" required /><NewPassword />
        </ActionForm></div>
      </details>
      <Logout />
    </>
  );
}
