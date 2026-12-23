import "server-only";

function need(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Variable d'environnement manquante : ${name} (voir .env.example)`);
  return value;
}
export const supabaseUrl = () => need("SUPABASE_URL");
export const publishableKey = () => need("SUPABASE_PUBLISHABLE_KEY");
export const secretKey = () => need("SUPABASE_SECRET_KEY");
