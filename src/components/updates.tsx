"use client";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LATEST, NOTES } from "@/lib/nouveautes";

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* stockage indisponible */ } };
type Live = { app: string; settings: string; program: number };
type Popup = "app" | "programme" | "notes" | null;

/** Pop-up de mise à jour : nouvelle version en ligne, programme modifié, puis liste des nouveautés. */
export function Updates({ user, role, settings, program = 0 }: { user: string; role: "eleve" | "coach"; settings: string; program?: number }) {
  // Mémorisé par compte : deux comptes peuvent partager le même téléphone.
  const seenProgram = `programme-vu:${user}`, seenNotes = `nouveautes:${user}`;
  const path = usePathname(), router = useRouter(), box = useRef<HTMLDialogElement>(null);
  const [popup, setPopup] = useState<Popup>(null);
  const [later, setLater] = useState("");
  const [live, setLive] = useState<Live>({ app: LATEST, settings, program });
  const stamp = Math.max(program, live.program), online = `${live.app}|${live.settings}`;
  // On ne coupe ni une séance en cours, ni l'écriture d'un programme.
  const busy = /^\/eleve\/seance\/|^\/coach\/programmes\/./.test(path);

  const check = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    const r = await fetch("/api/version", { cache: "no-store" }).catch(() => null);
    if (r?.ok) setLive(await r.json() as Live);
  }, []);
  useEffect(() => {
    const id = setInterval(check, 5 * 60_000);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", check); };
  }, [check]);

  useEffect(() => {
    if (busy) return setPopup(null);
    const stale = live.app > LATEST || Date.parse(live.settings) > Date.parse(settings);
    if (stale && later !== online) return setPopup("app");
    if (role === "eleve" && stamp) {
      const seen = read(seenProgram);
      if (seen === null) write(seenProgram, String(stamp)); // première visite : rien à annoncer
      else if (stamp > Number(seen)) return setPopup("programme");
    }
    setPopup((read(seenNotes) ?? "") < LATEST ? "notes" : null);
  }, [busy, live, settings, later, online, role, stamp, seenProgram, seenNotes]);
  useEffect(() => { const d = box.current; if (popup && !d?.open) d?.showModal(); if (!popup) d?.close(); }, [popup]);

  const dismiss = () => {
    if (popup === "app") setLater(online);
    if (popup === "programme") write(seenProgram, String(stamp));
    if (popup === "notes") write(seenNotes, LATEST);
    setPopup(null);
  };
  // Tout ce qui est sorti depuis la dernière visite, le plus récent d'abord.
  const unseen = popup === "notes" ? NOTES.filter((n) => n.id > (read(seenNotes) ?? "")).flatMap((n) => n[role]).slice(0, 7) : [];
  const [title, text] = popup === "app" ? ["Mise à jour disponible", "Une nouvelle version de l'application est prête."]
    : popup === "programme" ? ["Ton programme a changé", "Ton coach vient de le mettre à jour."] : [NOTES[0].title, ""];
  return (
    <dialog ref={box} aria-labelledby="maj-titre" className="popup" onCancel={(e) => { e.preventDefault(); dismiss(); }}>
      <p className="text-sm font-semibold text-accent-ink">{popup === "notes" ? "✨ Nouveautés" : "🔄 Mise à jour"}</p>
      <h2 id="maj-titre" className="mt-1 text-2xl font-extrabold">{title}</h2>
      {text && <p className="mt-2 text-mute">{text}</p>}
      {popup === "notes" && <ul className="mt-4 space-y-3">{unseen.map((x) => <li key={x} className="flex gap-3"><span aria-hidden className="font-bold text-accent-ink">✓</span><span>{x}</span></li>)}</ul>}
      <div className="mt-6 space-y-2">
        {popup === "app" && <button type="button" className="btn w-full" onClick={() => location.reload()}>Mettre à jour</button>}
        {popup === "programme" && <button type="button" className="btn w-full" onClick={() => { dismiss(); router.push("/eleve/programme"); router.refresh(); }}>Voir mon programme</button>}
        {popup === "notes" ? <button type="button" className="btn w-full" onClick={dismiss}>C&apos;est parti</button> : <button type="button" className="btn-2 w-full" onClick={dismiss}>Plus tard</button>}
      </div>
    </dialog>
  );
}
