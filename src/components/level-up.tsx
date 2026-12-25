"use client";
import { useEffect, useRef, useState } from "react";
import { type Maxes, LIFTS, LIFT_KEYS, num, total } from "@/lib/lifts";
import { AHEAD, type Gain, LEVELS, gains, level, trackName } from "@/lib/levels";
import { Medal, levelStyle } from "./levels";

/** Fête une montée de niveau ou un record battu. Mémorisé par compte, sur cet appareil. */
export function LevelUp({ user, name, app, best, weightClass }: { user: string; name: string; app: string; best: Maxes; weightClass: string }) {
  const box = useRef<HTMLDialogElement>(null);
  const [won, setWon] = useState<Gain[]>([]);
  const [error, setError] = useState("");
  const now = JSON.stringify(best);
  useEffect(() => {
    const key = `niveaux:${user}`;
    let before: Maxes | null = null;
    try { before = JSON.parse(localStorage.getItem(key) ?? "null"); if (!before) localStorage.setItem(key, now); } catch { return; }
    if (!before) return; // première visite : on part de là
    const list = gains(before, JSON.parse(now) as Maxes, weightClass);
    if (!list.length) return;
    // Attend son tour si un autre pop-up est ouvert.
    const id = setInterval(() => {
      if (document.querySelector("dialog[open]")) return;
      clearInterval(id); localStorage.setItem(key, now); setError(""); setWon(list); box.current?.showModal();
    }, 400);
    return () => clearInterval(id);
  }, [user, now, weightClass]);

  const top = won[0], up = top && top.to > top.from, l = top && LEVELS[top.to];
  const others = won.slice(1).filter((g) => g.to > g.from), next = top && level(top.track, top.kg, weightClass);
  const share = async () => {
    setError("");
    try {
      const blob = await poster({ name, app, best, gain: top, up });
      const file = new File([blob], "mon-niveau.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { if ((e as Error).name !== "AbortError") setError("L'image n'a pas pu être créée. Réessaie."); }
  };
  return (
    <dialog ref={box} aria-labelledby="niveau-titre" className="popup level-up text-center" style={top && levelStyle(top.to)}>
      {top && <>
        <span aria-hidden className="confetti">{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 0.13) % 1.6}s`, background: i % 3 ? (i % 3 === 1 ? l.from : l.to) : "var(--accent)" }} />)}</span>
        <p className="text-sm font-semibold text-accent-ink">{up ? (top.track === "total" ? "Niveau général débloqué" : `Niveau débloqué · ${trackName(top.track)}`) : "Nouveau record"}</p>
        <div className="my-6 flex justify-center"><Medal index={top.to} size={132} /></div>
        <h2 id="niveau-titre" className="text-4xl font-extrabold">{up ? l.name : `${num(top.kg)} kg`}</h2>
        <p className="mt-2 text-mute">{up ? l.say : `${trackName(top.track)} : +${num(top.gain)} kg. Bien joué !`}</p>
        {up && <p className="mt-3 text-lg font-bold tabular-nums">{trackName(top.track)} · {num(top.kg)} kg</p>}
        {up && top.to > 0 && <p className="mt-1 text-sm text-mute">Devant environ {num(AHEAD[top.to])} % des compétiteurs {`en ${weightClass || "-80 kg"}`}</p>}
        {others.length > 0 && <ul className="mt-4 flex flex-wrap justify-center gap-2">{others.map((g) => <li key={g.track} className="rounded-full bg-field px-3 py-1.5 text-sm font-medium">{LEVELS[g.to].mark} {trackName(g.track)} : {LEVELS[g.to].name}</li>)}</ul>}
        <p className="mt-4 text-sm text-mute">{next.next === undefined ? "Niveau maximum atteint 🔥" : `Plus que ${num(next.left)} kg avant ${LEVELS[top.to + 1].name}`}</p>
        <div className="mt-6 space-y-3"><button type="button" className="btn w-full" onClick={() => box.current?.close()}>Continuer</button><button type="button" className="btn-2 w-full" onClick={share}>Partager l&apos;image</button></div>
        <p role="status" className="mt-2 text-sm text-bad">{error}</p>
      </>}
    </dialog>
  );
}

/** Image verticale à publier, dessinée sur l'appareil : rien n'est envoyé. */
function poster({ name, app, best, gain, up }: { name: string; app: string; best: Maxes; gain: Gain; up: boolean }) {
  const c = document.createElement("canvas"), W = (c.width = 1080), H = (c.height = 1920), x = c.getContext("2d")!, l = LEVELS[gain.to];
  const font = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const text = (s: string, y: number, size: number, color: string, weight = 800, cx = W / 2, max = W - 140) => { x.font = `${weight} ${size}px ${font}`; x.fillStyle = color; x.fillText(s, cx, y, max); };
  x.textAlign = "center"; x.fillStyle = "#09090b"; x.fillRect(0, 0, W, H);
  const glow = x.createRadialGradient(W / 2, 700, 60, W / 2, 700, 980); glow.addColorStop(0, l.to); glow.addColorStop(1, "transparent");
  x.globalAlpha = 0.75; x.fillStyle = glow; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
  text(app, 170, 48, "#ffffff", 700); text(up ? (gain.track === "total" ? "NIVEAU GÉNÉRAL" : `NIVEAU ${trackName(gain.track).toUpperCase()}`) : "NOUVEAU RECORD", 290, 52, l.from);
  const disc = x.createLinearGradient(0, 400, 0, 960); disc.addColorStop(0, l.from); disc.addColorStop(1, l.to);
  x.fillStyle = disc; x.beginPath(); x.arc(W / 2, 680, 280, 0, 7); x.fill(); x.fillStyle = "#141417"; x.beginPath(); x.arc(W / 2, 680, 205, 0, 7); x.fill();
  text(l.mark, 755, 210, "#ffffff");
  text(up ? l.name : `${num(gain.kg)} kg`, 1130, 150, "#ffffff", 900); text(`${trackName(gain.track)} · ${up ? `${num(gain.kg)} kg` : `+${num(gain.gain)} kg`}`, 1220, 60, l.from, 700); text(name, 1340, 64, "#ffffff", 700);
  LIFT_KEYS.forEach((k, i) => { const cx = 165 + i * 250; text(best[k] === undefined ? "—" : num(best[k]), 1520, 76, "#ffffff", 800, cx, 230); text(LIFTS[k], 1575, 34, "#cbcbd3", 500, cx, 230); });
  text(`Total ${num(total(best))} kg`, 1730, 84, "#ffffff", 900);
  return new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("image"))), "image/png"));
}
