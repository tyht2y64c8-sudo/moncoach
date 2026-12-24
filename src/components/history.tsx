import { sendMessage } from "@/app/athlete-actions";
import { FEELINGS, formatDate } from "@/lib/dates";
import type { SetLog, WorkoutLog } from "@/lib/types";
import { ActionForm } from "./form";
import { Empty } from "./ui";

export function History({ logs, reply }: { logs: WorkoutLog[]; reply?: string }) {
  if (!logs.length) return <Empty>Aucune séance enregistrée pour le moment.</Empty>;
  return (
    <div className="space-y-3">
      {logs.map((l) => {
        const byExercise = new Map<string, SetLog[]>();
        for (const s of [...l.set_logs].sort((a, b) => a.set_number - b.set_number)) if (s.done) byExercise.set(s.exercise_name, [...(byExercise.get(s.exercise_name) ?? []), s]);
        return (
          <details key={l.id} className="card">
            <summary className="flex flex-wrap items-center justify-between gap-x-3"><span className="font-medium">{l.workout_title}</span>
              <span className="text-sm text-mute">{formatDate(l.performed_on)}{l.feeling ? ` · ${FEELINGS[l.feeling - 1]}` : ""}{l.finished_at ? "" : " · non terminée"}</span></summary>
            <ul className="mt-3 space-y-1 text-sm">
              {[...byExercise].map(([name, sets]) => (
                <li key={name}><span className="font-medium">{name}</span> <span className="text-mute">{sets.map((s) => `${s.reps ?? "?"}${s.load_kg ? ` × ${Number(s.load_kg).toLocaleString("fr-FR")} kg` : " reps"}`).join(", ")}</span></li>
              ))}
              {!byExercise.size && <li className="text-mute">Aucune série cochée.</li>}
            </ul>
            {l.comment && <blockquote className="mt-3 whitespace-pre-line border-t border-line pt-3">« {l.comment} »</blockquote>}
            {reply && <div className="mt-3 border-t border-line pt-3"><ActionForm action={sendMessage.bind(null, reply, l.id)} submit="Envoyer mon retour" quiet reset className="space-y-2"><textarea name="body" rows={2} maxLength={4000} required className="field" aria-label={`Retour sur ${l.workout_title}`} placeholder="Ton retour sur cette séance" /></ActionForm></div>}
          </details>
        );
      })}
    </div>
  );
}
