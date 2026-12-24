import type { Metadata } from "next";
import { changePassword } from "@/app/actions";
import { ActionForm, Area, Field } from "@/components/form";
import { Logout } from "@/components/logout";
import { NewPassword } from "@/components/password";
import { getSettings, requireCoach } from "@/lib/session";
import { saveSettings } from "../actions";
import { Look } from "./look";

export const metadata: Metadata = { title: "Mon app" };
const ZONES = ["Europe/Paris", "Europe/Brussels", "Europe/Zurich", "Europe/Luxembourg", "America/Montreal", "America/Martinique", "America/Guadeloupe", "America/Cayenne", "Indian/Reunion", "Indian/Mayotte", "Pacific/Noumea", "Pacific/Tahiti", "Africa/Casablanca", "Africa/Tunis", "Africa/Algiers", "Africa/Dakar", "Africa/Abidjan"];
export default async function Page() {
  await requireCoach();
  const s = await getSettings();
  const toggles = [["show_progress", "Courbes de charge", s.show_progress], ["show_body_weight", "Suivi du poids du corps", s.show_body_weight], ["show_rpe", "RPE dans les programmes", s.show_rpe], ["show_tempo", "Tempo dans les programmes", s.show_tempo]] as const;
  return (
    <>
      <div><h1>Mon app</h1><p className="text-mute">Ces réglages s'appliquent tout de suite pour tous tes élèves.</p></div>
      <ActionForm action={saveSettings} submit="Publier les modifications" className="space-y-6">
        <section className="card space-y-4"><h2>Identité</h2>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Nom de l'application" name="app_name" defaultValue={s.app_name} maxLength={40} required /><Field label="Slogan" name="tagline" defaultValue={s.tagline} maxLength={120} /></div>
          <Look accent={s.accent} theme={s.theme} version={s.updated_at} />
        </section>
        <section className="card space-y-4"><h2>Textes</h2>
          <Field label="Accueil de l'élève" name="welcome_message" defaultValue={s.welcome_message} maxLength={200} />
          <Field label="Jour sans séance" name="rest_day_message" defaultValue={s.rest_day_message} maxLength={300} />
          <Field label="Fin de séance" name="finish_message" defaultValue={s.finish_message} maxLength={200} />
          <Field label="Bouton « Contacter mon coach »" name="contact_url" defaultValue={s.contact_url} hint="Email, téléphone ou lien (ex. https://wa.me/33612345678). Laisse vide pour masquer le bouton." />
        </section>
        <section className="card"><h2 className="mb-2">Rubriques affichées</h2>
          {toggles.map(([name, label, on]) => <label key={name} className="flex min-h-11 items-center gap-3"><input type="checkbox" name={name} defaultChecked={on} className="size-5 accent-accent" />{label}</label>)}
        </section>
        <section className="card space-y-4"><h2>Réglages</h2>
          <label className="block"><span className="label">Fuseau horaire</span><select name="timezone" className="field" defaultValue={s.timezone}>{[...new Set([s.timezone, ...ZONES])].map((z) => <option key={z}>{z}</option>)}</select></label>
          <Area label="Politique de confidentialité : tes coordonnées" name="privacy_text" rows={4} defaultValue={s.privacy_text} hint="Indique ton nom ou ta société, ton adresse, un email de contact et tes hébergeurs. Ce texte s'ajoute au texte standard." />
        </section>
      </ActionForm>
      <details className="card"><summary className="font-semibold">Changer mon mot de passe</summary><div className="mt-4">
        <ActionForm action={changePassword} submit="Modifier" reset><Field label="Mot de passe actuel" name="current" type="password" autoComplete="current-password" required /><NewPassword /></ActionForm></div></details>
      <Logout />
    </>
  );
}
