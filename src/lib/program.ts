import { addDays } from "./dates";
import type { Program, Week, Workout } from "./types";

export type Status = "faite" | "manquee" | "avant" | "jour" | "avenir";
export type Planned = { workout: Workout; week: Week; program: Program; date: string; status: Status };

/** Déroule un programme assigné en séances datées, dans l'ordre. */
export function schedule(program: Program, today: string): Planned[] {
  if (!program.start_date) return [];
  const given = program.created_at.slice(0, 10);
  return [...program.program_weeks]
    .sort((a, b) => a.position - b.position)
    .flatMap((week) =>
      [...week.workouts]
        .sort((a, b) => a.day - b.day || a.position - b.position)
        .map((workout) => {
          const date = addDays(program.start_date!, (week.position - 1) * 7 + workout.day - 1);
          const status: Status = workout.workout_logs.some((l) => l.finished_at)
            ? "faite" : date < today ? (date < given ? "avant" : "manquee") // programme donné en cours de route
            : date === today ? "jour" : "avenir";
          return { workout, week, program, date, status };
        }),
    );
}

export const TREE = "*, program_weeks(*, workouts(*, workout_logs(finished_at, performed_on, feeling, comment), workout_exercises(*, exercises(*))))";
export const LIGHT_TREE = "*, program_weeks(id, position, note, workouts(id, title, day, position, notes, workout_logs(finished_at, performed_on, feeling, comment)))";
/** Comme LIGHT_TREE, avec le nom des exercices de chaque séance. */
export const VIEW_TREE = "*, program_weeks(id, position, note, workouts(id, title, day, position, notes, workout_exercises(position, exercises(name)), workout_logs(finished_at, performed_on, feeling, comment)))";

/** Où en est un élève : programme en cours, séances faites, date de fin. */
export function progress(programs: Program[], today: string) {
  const all = programs.flatMap((p) => schedule(p, today)).sort((a, b) => a.date.localeCompare(b.date));
  const last = all.at(-1), counted = all.filter((x) => x.status !== "avant");
  return {
    all, end: last?.date ?? "", title: last?.program.title ?? "", total: counted.length, done: counted.filter((x) => x.status === "faite").length,
    // Fini dès que plus aucune séance n'est à venir, même s'il en a manqué.
    finished: all.length > 0 && !all.some((x) => x.status === "jour" || x.status === "avenir"),
  };
}
