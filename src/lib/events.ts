import { formatDate } from "./dates";
import type { Planned, Status } from "./program";

export const KINDS = { competition: "Compétition", test: "Test", autre: "Autre" } as const;
export type Kind = keyof typeof KINDS;
export type Event = { id: string; student_id: string; kind: Kind; title: string; starts_on: string; ends_on: string | null; location: string; notes: string };
export type CalendarItem = { date: string; end?: string; kind: Kind | "seance"; title: string; sub?: string; notes?: string; href?: string; status?: Status };

export const eventDates = (e: Event) => (e.ends_on ? `du ${formatDate(e.starts_on)} au ${formatDate(e.ends_on)}` : formatDate(e.starts_on, true));
/** Compte à rebours : « J-45 », « Demain », « Aujourd'hui ». */
export function countdown(e: Event, now: string) {
  const n = Math.round((Date.parse(e.starts_on) - Date.parse(now)) / 86400_000);
  return n > 1 ? `J-${n}` : n === 1 ? "Demain" : (e.ends_on ?? e.starts_on) >= now ? (n === 0 ? "Aujourd'hui" : "En cours") : "Passé";
}
export const isPast = (e: Event, now: string) => (e.ends_on ?? e.starts_on) < now;

/** Réunit compétitions et séances. links : l'élève peut ouvrir ses séances. */
export function calendarItems(events: Event[], sessions: Planned[], links = false): CalendarItem[] {
  return [
    ...events.map((e): CalendarItem => ({ date: e.starts_on, end: e.ends_on ?? undefined, kind: e.kind, title: e.title, sub: e.location, notes: e.notes, href: links && e.kind === "competition" ? `/eleve/competition/${e.id}` : undefined })),
    ...sessions.map((p): CalendarItem => ({ date: p.date, kind: "seance", title: p.workout.title, sub: p.program.title, status: p.status, href: links ? `/eleve/seance/${p.workout.id}` : undefined })),
  ];
}
