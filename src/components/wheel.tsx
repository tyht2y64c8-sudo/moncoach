import Link from "next/link";
import { icon } from "@/lib/icons";

type Item = { href: string; label: string; count?: number };

/** Menu circulaire de l'accueil, en forme de disque : l'action principale au centre, les pages autour. */
export function Wheel({ center, items }: { center: { href: string; top: string; main: string }; items: (Item | false)[] }) {
  const list = items.filter((i): i is Item => Boolean(i));
  return (
    <div className="wheel-box"><nav aria-label="Menu" className="wheel">
      <ul>
        {list.map(({ href, label, count }, i) => {
          const a = (i / list.length) * 2 * Math.PI, at = (v: number) => `${(50 + 37.5 * v).toFixed(2)}%`;
          return (
            <li key={href} style={{ left: at(Math.sin(a)), top: at(-Math.cos(a)), animationDelay: `${i * 35}ms` }}>
              <Link href={href} aria-label={count ? `${label}, ${count} non lu${count > 1 ? "s" : ""}` : label} className="wheel-item bg-solid">
                <svg aria-hidden viewBox="0 0 24 24" className="size-6 text-accent-ink" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={icon(href)} /></svg>
                <span>{label}</span>
                {Boolean(count) && <b aria-hidden className="absolute right-0 top-0 min-w-5 rounded-full bg-accent px-1 text-center text-xs leading-5 text-on-accent">{count! > 9 ? "9+" : count}</b>}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link href={center.href} className="wheel-center bg-accent"><span className="line-clamp-2 text-xs font-medium leading-tight">{center.top}</span><span className="text-xl font-extrabold leading-tight">{center.main}</span></Link>
    </nav></div>
  );
}
