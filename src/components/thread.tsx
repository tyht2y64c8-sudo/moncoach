"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { markRead, sendMessage } from "@/app/athlete-actions";
import { formatDate } from "@/lib/dates";
import type { Message } from "@/lib/types";
import { ActionForm } from "./form";
import { Links } from "./rich";
import { Empty } from "./ui";

/** Conversation coach / élève. S'actualise toutes les 20 s tant que la page est affichée. */
export function Thread({ student, coach, messages, timezone }: { student: string; coach: boolean; messages: Message[]; timezone: string }) {
  const router = useRouter(), end = useRef<HTMLDivElement>(null);
  const unread = messages.some((m) => m.from_coach !== coach && !m.read_at), last = messages[messages.length - 1]?.id;
  useEffect(() => { if (unread) void markRead(student); }, [unread, last, student]);
  useEffect(() => { end.current?.scrollIntoView({ block: "center" }); }, [last]);
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 20_000);
    return () => clearInterval(id);
  }, [router]);
  const time = (iso: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: timezone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  return (
    <>
      {!messages.length && <Empty>{coach ? "Aucun message avec cet élève." : "Une question, une vidéo à montrer, un doute sur une charge ? Écris à ton coach."}</Empty>}
      <ol className="space-y-3" aria-label="Messages">
        {messages.map((m) => {
          const mine = m.from_coach === coach;
          return (
            <li key={m.id} className={`flex ${mine ? "justify-end" : ""}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${mine ? "rounded-br-md bg-accent text-on-accent [&_a]:text-inherit" : "rounded-bl-md bg-solid"}`}>
                {m.workout_logs && <p className={`mb-1 text-xs font-medium ${mine ? "" : "text-mute"}`}>Séance « {m.workout_logs.workout_title} » du {formatDate(m.workout_logs.performed_on)}</p>}
                <p className="whitespace-pre-line break-words"><Links text={m.body} /></p>
                <p className={`mt-1 text-right text-[11px] ${mine ? "" : "text-mute"}`}>{time(m.created_at)}{mine && m.read_at && " · Lu"}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <div ref={end} className="card"><ActionForm action={sendMessage.bind(null, student, null)} submit="Envoyer" reset className="space-y-3">
        <textarea name="body" className="field" rows={3} maxLength={4000} required aria-label="Ton message" placeholder="Ton message" />
        <p className="text-xs text-mute">Pour une vidéo, colle un lien (Google Drive, iCloud, YouTube).</p>
      </ActionForm></div>
    </>
  );
}
