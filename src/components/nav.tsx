"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS: Record<string, string> = {
  "/eleve": "M4 12h2m12 0h2M6 8v8m3-10v12m0-6h6m0-6v12m3-10v8",
  "/coach": "M4 12h2m12 0h2M6 8v8m3-10v12m0-6h6m0-6v12m3-10v8",
  programme: "M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 3.5h6v3H9zM9 11.5h6M9 15.5h4",
  calendrier: "M7 4v3m10-3v3M4 9.5h16M6 5.5h12a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2Z",
  progres: "M4 19h16M5 15l4.5-5 3.5 3 6-7m0 0h-4m4 0v4",
  profil: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7.5 8a7.5 7.5 0 0 1 15 0",
  eleves: "M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 19.5a6.5 6.5 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 6.5m2 2.6a6.5 6.5 0 0 1 3.5 5.4",
  exercices: "M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01",
  personnalisation: "M4 7h9m4 0h3M4 17h3m4 0h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm-6 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
};
const icon = (href: string) => ICONS[href] ?? ICONS[href.split("/").pop()!.replace(/^programmes$/, "programme")];

export function Nav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Navigation principale" className="dock fixed inset-x-0 bottom-0 z-20 bg-solid pb-[env(safe-area-inset-bottom)] md:static md:bg-transparent md:pb-0">
      <ul className="flex md:gap-1">
        {items.map(({ href, label }, i) => {
          const active = i === 0 ? path === href : path.startsWith(href);
          return (
            <li key={href} className="min-w-0 flex-1 md:flex-none">
              <Link href={href} aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 px-0.5 text-center text-[11px] font-medium md:min-h-11 md:rounded-xl md:px-3 md:text-sm ${active ? "text-accent-ink md:bg-field" : "text-mute"}`}>
                <svg aria-hidden viewBox="0 0 24 24" className="size-6 md:hidden" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={icon(href)} /></svg>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
