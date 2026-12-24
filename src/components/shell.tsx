import Link from "next/link";
import type { Settings } from "@/lib/types";
import { Nav } from "./nav";
import { Disc } from "./relief";
import { Logo } from "./ui";

export function Shell({ settings, home, items, wide, messages, children }: {
  settings: Settings; home: string; items: { href: string; label: string }[]; wide?: boolean; messages?: { href: string; unread: number }; children: React.ReactNode;
}) {
  const width = wide ? "max-w-5xl" : "max-w-2xl";
  return (
    <>
      <header className="pt-[env(safe-area-inset-top)]">
        <div className={`mx-auto flex ${width} items-center justify-between gap-3 px-4 py-3`}>
          <Link href={home} className="flex min-h-11 min-w-0 items-center gap-2 font-bold">
            <Logo name={settings.app_name} version={settings.updated_at} /> <span className="truncate">{settings.app_name}</span>
          </Link>
          <div className="flex items-center gap-1">
            <Nav items={items} />
            {messages && <Link href={messages.href} aria-label={messages.unread ? `Messages, ${messages.unread} non lu${messages.unread > 1 ? "s" : ""}` : "Messages"} className="relative flex size-11 shrink-0 items-center justify-center rounded-xl bg-field">
              <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" /></svg>
              {messages.unread > 0 && <span aria-hidden className="absolute -right-1 -top-1 min-w-5 rounded-full bg-accent px-1 text-center text-xs font-bold leading-5 text-on-accent">{messages.unread > 9 ? "9+" : messages.unread}</span>}
            </Link>}
          </div>
        </div>
      </header>
      <main className={`mx-auto ${width} space-y-8 px-4 pb-32 pt-4 md:pb-12`}>{children}</main>
    </>
  );
}

/** Écrans hors connexion : connexion, invitation, consentement… */
export function Gate({ settings, title, children }: { settings: Settings; title: string; children: React.ReactNode }) {
  return (
    <main className="gate mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex items-center gap-3">
        <Logo name={settings.app_name} version={settings.updated_at} size={48} />
        <div><p className="font-bold">{settings.app_name}</p><p className="text-sm text-mute">{settings.tagline}</p></div>
        <span className="ml-auto"><Disc size={84} /></span>
      </div>
      <div className="card space-y-5"><h1>{title}</h1>{children}</div>
    </main>
  );
}
