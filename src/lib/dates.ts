// Les dates sont manipulées en texte AAAA-MM-JJ pour éviter tout décalage horaire.
export const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
export const FEELINGS = ["Très dur", "Dur", "Correct", "Bien", "Excellent"];

export function today(timezone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function mondayOf(date: string) {
  return addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
}
export function formatDate(date: string, long = false) {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "UTC", day: "numeric", month: long ? "long" : "short", ...(long ? { weekday: "long" } : {}),
  } as Intl.DateTimeFormatOptions).format(new Date(`${date}T00:00:00Z`));
}
export const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** Jour de la semaine d'une date. */
export const weekday = (date: string) => DAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];
