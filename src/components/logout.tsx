import { logout } from "@/app/actions";
export function Logout() {
  return <form action={logout}><button className="btn-2 w-full">Déconnexion</button></form>;
}
