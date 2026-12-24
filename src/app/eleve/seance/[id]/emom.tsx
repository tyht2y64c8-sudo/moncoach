"use client";
import { useEffect, useRef, useState } from "react";

function beep(audio: AudioContext | null, hz: number, seconds: number) {
  if (!audio || audio.state === "closed") return;
  void audio.resume();
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.frequency.value = hz; g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + seconds);
}

/** Chrono EMOM : un signal au début de chaque minute. L'écran reste allumé. */
export function EmomTimer({ start, minutes, name, audio, onClose }: { start: number; minutes: number; name: string; audio: AudioContext | null; onClose: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const heard = useRef(0);
  const elapsed = (now - start) / 1000, minute = Math.floor(elapsed / 60) + 1, over = minute > minutes;
  const left = elapsed < 0 ? Math.ceil(-elapsed) : 60 - Math.floor(elapsed % 60);

  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now(), m = Math.floor((t - start) / 60000) + 1;
      setNow(t);
      if (m <= heard.current) return;
      heard.current = m;
      navigator.vibrate?.(300);
      if (m > minutes) { clearInterval(id); beep(audio, 520, 1.2); } else beep(audio, 880, 0.5);
    }, 100);
    return () => clearInterval(id);
  }, [start, minutes, audio]);

  useEffect(() => {
    let lock: WakeLockSentinel | undefined, gone = false;
    const hold = () => { if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").then((l) => { if (gone) void l.release(); else lock = l; }).catch(() => { /* non autorisé */ }); };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => { gone = true; document.removeEventListener("visibilitychange", hold); void lock?.release(); };
  }, []);

  return (
    <div role="timer" aria-label="Chrono EMOM" className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-2xl px-3 md:bottom-4">
      <div className="overflow-hidden rounded-xl border border-line bg-field shadow-lg">
        <div className="h-1 bg-accent" style={{ width: `${over ? 100 : Math.max(0, (elapsed / (minutes * 60)) * 100)}%` }} />
        <div className="flex items-center gap-3 p-2 pl-4">
          <span className="text-3xl font-bold tabular-nums">{over ? "✓" : left}</span>
          <span className="mr-auto min-w-0"><span className="block font-semibold">{over ? "EMOM terminé" : elapsed < 0 ? "Prépare-toi" : `Minute ${minute} / ${minutes}`}</span><span className="block truncate text-sm text-mute">{name}</span></span>
          <button type="button" className="btn-2" onClick={() => { if (audio && audio.state !== "closed") void audio.close(); onClose(); }}>{over ? "Fermer" : "Arrêter"}</button>
        </div>
      </div>
    </div>
  );
}
