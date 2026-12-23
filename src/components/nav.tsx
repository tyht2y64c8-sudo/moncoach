"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:static md:border-0 md:bg-transparent md:pb-0">
      <ul className="flex md:gap-1">
        {items.map(({ href, label }, i) => {
          const active = i === 0 ? path === href : path.startsWith(href);
          return (
            <li key={href} className="min-w-0 flex-1 md:flex-none">
              <Link href={href} aria-current={active ? "page" : undefined}
                className={`flex min-h-14 items-center justify-center px-1 text-center text-[13px] font-medium md:min-h-11 md:rounded-lg md:px-3 md:text-sm ${active ? "text-accent-ink shadow-[inset_0_2px_0_var(--accent)] md:bg-field md:shadow-none" : "text-mute"}`}>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
