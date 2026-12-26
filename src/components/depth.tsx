"use client";
import { useEffect, useState } from "react";

const EFFECTS = "effets-4d", SENSOR = "mouvement";
type Permission = { requestPermission?: () => Promise<"granted" | "denied"> };
const store = (k: string, v?: string) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* stockage indisponible */ } return null; };
const still = () => document.documentElement.dataset.effets === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v: number) => Math.max(-1, Math.min(1, v));
const askSensor = () => {
  const ask = typeof DeviceOrientationEvent === "undefined" ? undefined : (DeviceOrientationEvent as unknown as Permission).requestPermission;
  return ask ? ask.call(DeviceOrientationEvent) : undefined;
};

/** Moteur du relief animé : le fond et le menu suivent le téléphone, le doigt posé sur le menu, ou la souris. Rien ne bouge pendant le défilement. */
export function Depth() {
  useEffect(() => {
    if (store(EFFECTS) === "off") document.documentElement.dataset.effets = "off";
    let frame = 0, moved = -1e3, x = 0, y = 0, tx = 0, ty = 0, base: [number, number] | null = null;
    const draw = () => {
      frame = 0;
      const off = still(), gx = off ? 0 : tx, gy = off ? 0 : ty;
      x += (gx - x) * 0.14; y += (gy - y) * 0.14;
      if (Math.abs(gx - x) < 0.004 && Math.abs(gy - y) < 0.004) { x = gx; y = gy; }
      for (const [name, depth] of [[".decor, .photo, .photo-low", -13], [".dust", 22]] as const)
        for (const el of document.querySelectorAll<HTMLElement>(name)) el.style.translate = off ? "" : `${(x * depth).toFixed(1)}px ${(y * depth).toFixed(1)}px`;
      for (const el of document.querySelectorAll<HTMLElement>(".wheel")) { el.style.setProperty("--rx", `${(-y * 11).toFixed(2)}deg`); el.style.setProperty("--ry", `${(x * 11).toFixed(2)}deg`); }
      if (x !== gx || y !== gy) wake();
    };
    const wake = () => { frame ||= requestAnimationFrame(draw); };
    const scrolling = () => { moved = performance.now(); };
    const point = (e: PointerEvent) => { if (e.pointerType !== "mouse" && !(e.target as Element | null)?.closest?.(".wheel")) return; tx = clamp((e.clientX / innerWidth) * 2 - 1); ty = clamp((e.clientY / innerHeight) * 2 - 1); wake(); };
    const leave = (e: PointerEvent) => { if (e.pointerType !== "mouse") { tx = ty = 0; wake(); } };
    const tilt = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null || performance.now() - moved < 200) return;
      // La position de repos suit doucement la façon dont le téléphone est tenu.
      base ??= [e.gamma, e.beta];
      base = [base[0] + (e.gamma - base[0]) * 0.01, base[1] + (e.beta - base[1]) * 0.01];
      tx = clamp((e.gamma - base[0]) / 18); ty = clamp((e.beta - base[1]) / 18); wake();
    };
    // L'iPhone n'accepte la demande qu'après un appui.
    const again = () => { if (store(SENSOR) === "1") void askSensor()?.catch(() => { /* refusé */ }); };
    addEventListener("pointermove", point, { passive: true }); addEventListener("pointerdown", point, { passive: true });
    addEventListener("pointerup", leave); addEventListener("pointercancel", leave);
    addEventListener("scroll", scrolling, { passive: true }); addEventListener("deviceorientation", tilt); addEventListener("effets", wake);
    addEventListener("click", again, { once: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", point); removeEventListener("pointerdown", point); removeEventListener("pointerup", leave); removeEventListener("pointercancel", leave);
      removeEventListener("scroll", scrolling); removeEventListener("deviceorientation", tilt); removeEventListener("effets", wake); removeEventListener("click", again);
    };
  }, []);
  // Particules à trois profondeurs, positions fixes pour un rendu identique côté serveur.
  return <div aria-hidden className="dust">{Array.from({ length: 18 }, (_, i) => {
    const far = i % 3, size = [3, 5, 9][far];
    return <i key={i} style={{ left: `${(i * 37 + 9) % 100}%`, width: size, height: size, opacity: [0.7, 0.5, 0.28][far], filter: `blur(${[0, 0.6, 2.5][far]}px)`, animationDuration: `${[26, 19, 13][far] + (i % 4) * 2}s`, animationDelay: `-${(i * 7) % 26}s` }} />;
  })}</div>;
}

/** Réglage des effets, gardé sur ce téléphone. */
export function DepthSettings() {
  const [on, setOn] = useState(true), [sensor, setSensor] = useState<"" | "possible" | "ok" | "refus">("");
  useEffect(() => {
    setOn(store(EFFECTS) !== "off");
    if (typeof DeviceOrientationEvent !== "undefined" && (DeviceOrientationEvent as unknown as Permission).requestPermission) setSensor(store(SENSOR) === "1" ? "ok" : "possible");
  }, []);
  const toggle = () => {
    const next = !on;
    setOn(next); store(EFFECTS, next ? "on" : "off");
    if (next) delete document.documentElement.dataset.effets; else document.documentElement.dataset.effets = "off";
    dispatchEvent(new Event("effets"));
  };
  const enable = async () => {
    const r = await askSensor()?.catch(() => "denied");
    if (r === "granted") store(SENSOR, "1");
    setSensor(r === "granted" ? "ok" : "refus");
  };
  return (
    <div className="space-y-3">
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={on} onChange={toggle} className="size-5 accent-accent" />Relief animé</label>
      {on && (sensor === "possible" || sensor === "refus") && <button type="button" className="btn" onClick={enable}>Suivre les mouvements du téléphone</button>}
      {on && sensor === "ok" && <p className="text-sm text-good">✓ Le décor suit ton téléphone</p>}
      {sensor === "refus" && <p className="text-sm text-bad">L&apos;iPhone a refusé l&apos;accès au mouvement. Ferme l&apos;application, rouvre-la et réessaie.</p>}
      <p className="text-sm text-mute">Décoche si les animations te gênent. Ce choix reste sur ce téléphone.</p>
    </div>
  );
}
