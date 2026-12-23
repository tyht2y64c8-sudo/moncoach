import Link from "next/link";
export default function NotFound() {
  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-20">
      <h1>Page introuvable</h1>
      <p className="text-mute">Elle a peut-être été supprimée, ou tu n'y as pas accès.</p>
      <Link className="btn" href="/">Retour à l'accueil</Link>
    </main>
  );
}
