import type { Status } from "@/lib/program";

const STATUS: Record<Status, [string, string, string]> = {
  faite: ["✓", "Faite", "text-good"],
  manquee: ["✕", "Manquée", "text-bad"],
  jour: ["●", "Aujourd'hui", "text-accent-ink"],
  avenir: ["○", "À venir", "text-mute"],
};
export function StatusTag({ status }: { status: Status }) {
  const [icon, label, color] = STATUS[status];
  return <span className={`shrink-0 text-sm font-medium ${color}`}><span aria-hidden>{icon}</span> {label}</span>;
}
export function Logo({ name, version, size = 32 }: { name: string; version: string; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/icone/192?v=${encodeURIComponent(version)}`} width={size} height={size} alt="" className="rounded-lg" title={name} />;
}
export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line p-6 text-center text-mute">{children}</div>;
}
export const prescription = (e: { sets: number; reps: string; load: string }) =>
  [`${e.sets} × ${e.reps || "—"}`, e.load].filter(Boolean).join(" · ");
export const rest = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60}` : ""}` : `${s} s`);
