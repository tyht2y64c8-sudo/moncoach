export const dynamic = "force-static";
export function GET() {
  return new Response(
    `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Hors connexion</title>
<body style="margin:0;min-height:100dvh;display:grid;place-content:center;gap:16px;padding:24px;background:#111113;color:#f5f5f6;font:16px system-ui;text-align:center">
<h1 style="margin:0;font-size:24px">Pas de connexion</h1><p style="margin:0">Une séance ouverte reste utilisable. Pour le reste, réessaie une fois le réseau revenu.</p>
<a href="" style="color:#fff">Réessayer</a></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8" } },
  );
}
