import Link from "next/link";
import { icon } from "@/lib/icons";

/** Dossier : une chemise à onglet. `alert` le signale en couleur. */
export function Folder({ href, title, info, alert, name }: { href: string; title: string; info?: string; alert?: string; name?: string }) {
  return (
    <li className="min-w-0"><Link href={href} className={`folder ${alert ? "folder-alert" : ""}`}>
      <svg aria-hidden viewBox="0 0 24 24" className="size-6 text-accent-ink" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={icon(name ?? href)} /></svg>
      <span className="mt-auto block w-full break-words font-semibold leading-tight">{title}</span>
      {info && <span className="line-clamp-2 text-sm leading-snug text-mute">{info}</span>}
      {alert && <span className="text-sm font-semibold leading-snug text-accent-ink">{alert}</span>}
    </Link></li>
  );
}
export const Folders = ({ children }: { children: React.ReactNode }) => <ul className="grid grid-cols-2 gap-x-3 gap-y-6 pt-3 sm:grid-cols-3 lg:grid-cols-4">{children}</ul>;

/** Alerte de fin de programme. */
export function Finished({ name, title, done, total, href }: { name: string; title: string; done: number; total: number; href: string }) {
  return (
    <div className="card flex flex-wrap items-center justify-between gap-4 border-2 border-accent">
      <div className="min-w-0"><p className="font-semibold text-accent-ink">🏁 Programme fini</p><p className="text-lg font-bold">{name}</p>
        <p className="text-sm text-mute">« {title} »{total > 0 && ` · ${done} / ${total} séances faites`}</p></div>
      <Link href={href} className="btn">Donner la suite</Link>
    </div>
  );
}
