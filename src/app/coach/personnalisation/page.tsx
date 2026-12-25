import type { Metadata } from "next";
import { changePassword } from "@/app/actions";
import { BackgroundPicker } from "@/components/background";
import { DepthSettings } from "@/components/depth";
import { ActionForm, Area, Field } from "@/components/form";
import { InviteForm } from "@/components/invite";
import { Logout } from "@/components/logout";
import { NewPassword } from "@/components/password";
import { getBackground } from "@/lib/athlete";
import { addDays, mondayOf, today } from "@/lib/dates";
import { getSettings, requireCoach } from "@/lib/session";
import { db } from "@/lib/supabase";
import { deleteStudent, newLink, saveSettings } from "../actions";
import { Look } from "./look";

export const metadata: Metadata = { title: "Mon app" };
const ZONES = ["Europe/Paris", "Europe/Brussels", "Europe/Zurich", "Europe/Luxembourg", "America/Montreal", "America/Martinique", "America/Guadeloupe", "America/Cayenne", "Indian/Reunion", "Indian/Mayotte", "Pacific/Noumea", "Pacific/Tahiti", "Africa/Casablanca", "Africa/Tunis", "Africa/Algiers", "Africa/Dakar", "Africa/Abidjan"];
export default async function Page() {
  const photo = await getBackground((await requireCoach()).id);
  const s = await getSettings(), supabase = await db();
  const [students, templates] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, active").eq("role", "eleve").order("full_name"),
    supabase.from("programs").select("id, title").is("student_id", null).eq("archived", false).order("title"),
  ]);
  const bad = students.error ?? templates.error;
  if (bad) throw new Error(bad.message);
  const toggles = [["show_progress", "Courbes de charge", s.show_progress], ["show_body_weight", "Suivi du poids du corps", s.show_body_weight], ["show_rpe", "RPE dans les programmes", s.show_rpe], ["show_tempo", "Tempo dans les programmes", s.show_tempo], ["show_checkin", "Forme du jour", s.show_checkin], ["show_messages", "Messagerie coach / élève", s.show_messages], ["show_tools", "Outils (disques, échauffement, pourcentages)", s.show_tools], ["show_guides", "Guides", s.show_guides]] as const;
  return (
    <>
      <h1>Mon app</h1>
      <section className="space-y-3"><h2>Gérer mes élèves</h2>
        <details className="card"><summary className="font-semibold">Inviter un élève</summary><div className="mt-4"><InviteForm templates={templates.data!} start={addDays(mondayOf(today(s.timezone)), 7)} /></div></details>
        {students.data!.length > 0 && <div className="list">{students.data!.map((p) => (
          <details key={p.id} className="px-4 py-3"><summary><span className="font-medium">{p.full_name}</span>{!p.active && <span className="ml-2 text-sm text-bad">Accès désactivé</span>}</summary>
            <div className="mt-4 space-y-5"><p className="break-all text-sm text-mute">{p.email}</p>
              <ActionForm action={newLink.bind(null, p.id)} quiet submit="Créer un nouveau lien d'accès" />
              <div className="border-t border-line pt-4"><ActionForm action={deleteStudent.bind(null, p.id)} submit={`Supprimer ${p.full_name}`} danger>
                <Field label="Écris SUPPRIMER pour confirmer" name="confirm" autoComplete="off" required hint="Compte, programmes et historique seront effacés sans retour possible." /></ActionForm></div></div>
          </details>))}</div>}
      </section>
      <section className="card space-y-4"><h2>Ma photo de fond</h2><BackgroundPicker coach colors={photo?.colors} src={photo?.src ?? null} veil={photo?.veil ?? 65} /></section>
      <section className="card space-y-3"><h2>Effets 4D</h2><DepthSettings /></section>
      <div><h2>Réglages de l&apos;application</h2><p className="text-mute">Ils s&apos;appliquent tout de suite pour tous tes élèves.</p></div>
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
        <section className="card space-y-4"><h2>Forme du jour</h2>
          <p className="text-sm text-mute">L&apos;app propose à l&apos;élève d&apos;ajuster ses charges de renfo selon sa fatigue. Les mouvements de compétition ne changent jamais.</p>
          <div className="grid grid-cols-2 gap-4"><Field label="Fatigue faible : + %" name="fatigue_up" type="number" min={0} max={20} defaultValue={s.fatigue_up} /><Field label="Fatigue élevée : − %" name="fatigue_down" type="number" min={0} max={40} defaultValue={s.fatigue_down} /></div>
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
