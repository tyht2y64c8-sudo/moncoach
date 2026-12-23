// Clés fictives, valables uniquement pour la base de test locale.
import { createHmac } from "node:crypto";
import { writeFileSync } from "node:fs";
export const secret = "secret-de-test-local-de-plus-de-32-caracteres";
const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (role) => { const h = `${b({ alg: "HS256", typ: "JWT" })}.${b({ role, iss: "local", exp: 4102444800 })}`; return `${h}.${createHmac("sha256", secret).update(h).digest("base64url")}`; };
writeFileSync(new URL("../../.env.test.local", import.meta.url), `SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_PUBLISHABLE_KEY=${jwt("anon")}
SUPABASE_SECRET_KEY=${jwt("service_role")}
SETUP_CODE=code-de-test-local
`);
