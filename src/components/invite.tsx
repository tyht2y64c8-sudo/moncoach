import { inviteStudent } from "@/app/coach/actions";
import { ActionForm, Field } from "./form";

/** Crée l'accès d'un élève et affiche son lien d'invitation. */
export function InviteForm({ templates, start }: { templates: { id: string; title: string }[]; start: string }) {
  return (
    <ActionForm action={inviteStudent} submit="Créer son accès" reset>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Nom" name="name" required /><Field label="Email" name="email" type="email" required /></div>
          <Field label="Objectif (facultatif)" name="objective" />
          {templates.length > 0 && <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="label">Son programme</span><select name="program" className="field" defaultValue=""><option value="">Plus tard</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select>
              <span className="mt-1 block text-sm text-mute">Visible par toi et par cet élève uniquement.</span></label>
            <Field label="Semaine de départ" name="start" type="date" defaultValue={start} hint="Démarre le lundi de cette semaine." />
          </div>}
        </ActionForm>
  );
}
