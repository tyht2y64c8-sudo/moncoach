"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-20">
      <h1>La page n'a pas pu se charger</h1>
      <p className="text-mute">Vérifie ta connexion puis réessaie.</p>
      <button className="btn" onClick={() => { reset(); location.reload(); }}>Réessayer</button>
    </main>
  );
}
