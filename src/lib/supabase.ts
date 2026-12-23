import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { publishableKey, secretKey, supabaseUrl } from "./env";

/** Client agissant au nom de l'utilisateur connecté : les règles RLS s'appliquent. */
export async function db() {
  const store = await cookies();
  return createServerClient(supabaseUrl(), publishableKey(), {
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Composant serveur : le rafraîchissement est fait par proxy.ts.
        }
      },
    },
  });
}

/**
 * Client serveur qui IGNORE les règles RLS. Réservé à la gestion des comptes
 * et des liens d'accès, toujours après une vérification explicite.
 */
export function admin() {
  return createClient(supabaseUrl(), secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
