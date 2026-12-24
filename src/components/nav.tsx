"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { icon } from "@/lib/icons";

export function Nav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Navigation principale" className="dock fixed inset-x-0 bottom-0 z-20 pb-[env(safe-area-inset-bottom)] md:static md:bg-transparent md:pb-0">
      <ul className="flex md:gap-1">
        {items.map(({ href, label }, i) => {
          const active = i === 0 ? path === href : path.startsWith(href);
          return (
            <li key={href} className="min-w-0 flex-1 md:flex-none">
              <Link href={href} aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 px-0.5 text-center text-[11px] font-medium md:min-h-11 md:rounded-xl md:px-3 md:text-sm ${active ? "text-accent-ink md:bg-field" : "text-ink md:text-mute"}`}>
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
