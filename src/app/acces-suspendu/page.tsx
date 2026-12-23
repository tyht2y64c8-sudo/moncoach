import { Gate } from "@/components/shell";
import { getSettings } from "@/lib/session";
import { logout } from "../actions";
export default async function Page() {
  const s = await getSettings();
  return (
    <Gate settings={s} title="Accès suspendu">
      <p>Ton accès n'est plus actif. Contacte ton coach pour le réactiver.</p>
      {s.contact_url && <a className="btn" href={s.contact_url}>Contacter mon coach</a>}
      <form action={logout}><button className="btn-2">Se déconnecter</button></form>
    </Gate>
  );
}
