import Link from "next/link";
import type { Settings } from "@/lib/types";
import { logout } from "@/app/actions";
import { Nav } from "./nav";
import { Logo } from "./ui";

export function Shell({ settings, home, items, wide, children }: {
  settings: Settings; home: string; items: { href: string; label: string }[]; wide?: boolean; children: React.ReactNode;
}) {
  const width = wide ? "max-w-5xl" : "max-w-2xl";
  return (
    <>
      <header className="border-b border-line pt-[env(safe-area-inset-top)]">
        <div className={`mx-auto flex ${width} items-center justify-between gap-3 px-4 py-2`}>
          <Link href={home} className="flex min-h-11 min-w-0 items-center gap-2 font-bold">
            <Logo name={settings.app_name} version={settings.updated_at} /> <span className="truncate">{settings.app_name}</span>
          </Link>
          <Nav items={items} />
          <form action={logout}><button className="min-h-11 whitespace-nowrap text-sm text-mute">Déconnexion</button></form>
        </div>
      </header>
      <main className={`mx-auto ${width} space-y-6 px-4 pb-28 pt-6 md:pb-12`}>{children}</main>
    </>
  );
}

/** Écrans hors connexion : connexion, invitation, consentement… */
export function Gate({ settings, title, children }: { settings: Settings; title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex items-center gap-3">
        <Logo name={settings.app_name} version={settings.updated_at} size={48} />
        <div><p className="font-bold">{settings.app_name}</p><p className="text-sm text-mute">{settings.tagline}</p></div>
      </div>
      <h1>{title}</h1>
      {children}
    </main>
  );
}
