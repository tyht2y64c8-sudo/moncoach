import type { Lift } from "./lifts";

export type Profile = {
  id: string;
  role: "coach" | "eleve";
  full_name: string;
  email: string;
  active: boolean;
  health_consent: boolean | null;
};
export type Settings = {
  app_name: string;
  tagline: string;
  accent: string;
  theme: "sombre" | "clair";
  welcome_message: string;
  rest_day_message: string;
  finish_message: string;
  contact_url: string;
  timezone: string;
  show_progress: boolean;
  show_body_weight: boolean;
  show_rpe: boolean;
  show_tempo: boolean;
  show_checkin: boolean;
  show_messages: boolean;
  show_tools: boolean;
  show_guides: boolean;
  fatigue_up: number;
  fatigue_down: number;
  privacy_text: string;
  updated_at: string;
};
export type Exercise = { id: string; name: string; muscle: string; instructions: string; video_url: string; lift: Lift | null };
export type WorkoutExercise = {
  id: string;
  exercise_id: string;
  position: number;
  sets: number;
  reps: string;
  load: string;
  rpe: string;
  rest_seconds: number;
  tempo: string;
  comment: string;
  exercises: Exercise;
};
export type SetLog = {
  workout_exercise_id: string | null;
  exercise_id: string | null;
  exercise_name: string;
  set_number: number;
  reps: number | null;
  load_kg: number | null;
  done: boolean;
};
export type WorkoutLog = {
  id: string;
  workout_id: string | null;
  workout_title: string;
  performed_on: string;
  finished_at: string | null;
  feeling: number | null;
  comment: string;
  set_logs: SetLog[];
};
export type LogState = Pick<WorkoutLog, "finished_at" | "performed_on" | "feeling" | "comment">;
export type Workout = {
  id: string;
  title: string;
  day: number;
  notes: string;
  position: number;
  workout_logs: LogState[];
  workout_exercises: WorkoutExercise[];
};
export type Week = { id: string; position: number; note: string; workouts: Workout[] };
export type Program = {
  id: string;
  title: string;
  description: string;
  student_id: string | null;
  start_date: string | null;
  /** Décalage choisi par l'élève, en jours. */
  shift_days: number;
  placed_from: string | null;
  placed_at: string | null;
  archived: boolean;
  created_at: string;
  program_weeks: Week[];
};
export type Checkin = { student_id: string; day: string; fatigue: number; sleep: number; joints: number; note: string };
export type Message = { id: string; student_id: string; from_coach: boolean; body: string; created_at: string; read_at: string | null; workout_logs: { workout_title: string; performed_on: string } | null };
export type Guide = { id: string; title: string; category: string; body: string; position: number; published: boolean };
export type ActionResult = { ok?: string; error?: string; link?: string };
