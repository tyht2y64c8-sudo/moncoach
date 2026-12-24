"use client";
import { useState } from "react";
import { themeVars } from "@/lib/theme";

const COLORS = [["Orange", "#ff7a1a"], ["Rouge", "#e5383b"], ["Jaune", "#ffc400"], ["Vert", "#2fbf71"], ["Bleu", "#2f80ed"], ["Violet", "#8b5cf6"], ["Rose", "#ec4899"]];

export function Look({ accent, theme, version }: { accent: string; theme: "sombre" | "clair"; version: string }) {
  const [color, setColor] = useState(accent);
  const [mode, setMode] = useState(theme);
  const [logo, setLogo] = useState("");
  const [error, setError] = useState("");

  const pick = async (file?: File) => {
    if (!file) return;
    try {
      // Recadre dans un carré de 512 px, format attendu pour l'icône du téléphone.
      const img = await createImageBitmap(file);
      const canvas = document.createElement("canvas"); canvas.width = canvas.height = 512;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = mode === "sombre" ? "#09090b" : "#ffffff"; ctx.fillRect(0, 0, 512, 512);
      const k = Math.min(512 / img.width, 512 / img.height);
      ctx.drawImage(img, (512 - img.width * k) / 2, (512 - img.height * k) / 2, img.width * k, img.height * k);
      const data = canvas.toDataURL("image/png").split(",")[1];
      if (data.length > 900_000) throw new Error();
      setLogo(data); setError("");
    } catch { setError("Cette image n'est pas utilisable. Essaie un PNG ou un JPG plus simple."); }
  };
  return (
    <div className="space-y-4">
      <div><span className="label">Logo</span>
        <div className="flex flex-wrap items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo && logo !== "supprimer" ? `data:image/png;base64,${logo}` : `/icone/192?v=${encodeURIComponent(version)}`} alt="Logo actuel" className={`size-16 rounded-xl ${logo === "supprimer" ? "opacity-30" : ""}`} />
          <label className="btn-2 cursor-pointer focus-within:outline-2">Choisir une image<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} /></label>
          <button type="button" className="btn-2" onClick={() => setLogo("supprimer")}>Retirer le logo</button>
        </div>
        {error && <p className="mt-2 text-sm text-bad">{error}</p>}
        <input type="hidden" name="logo" value={logo} /></div>
      <fieldset><legend className="label">Couleur</legend>
        <div className="flex flex-wrap items-center gap-2">
          {COLORS.map(([name, hex]) => <button key={hex} type="button" aria-label={name} aria-pressed={color.toLowerCase() === hex} onClick={() => setColor(hex)} style={{ background: hex }} className={`size-11 rounded-lg ${color.toLowerCase() === hex ? "outline-2 outline-offset-2 outline-ink" : ""}`} />)}
          <label className="flex items-center gap-2 text-sm text-mute"><input type="color" name="accent" value={color} onChange={(e) => setColor(e.target.value)} className="size-11 rounded-lg bg-transparent" />Autre</label>
        </div></fieldset>
      <fieldset><legend className="label">Fond</legend>
        <div className="flex gap-5">{(["sombre", "clair"] as const).map((t) => <label key={t} className="flex min-h-11 items-center gap-2 "><input type="radio" name="theme" value={t} checked={mode === t} onChange={() => setMode(t)} className="size-5 accent-accent" />{t === "sombre" ? "Sombre, salle de sport" : "Clair, uni"}</label>)}</div></fieldset>
      <div><span className="label">Aperçu</span>
        <div data-theme={mode} style={themeVars(color, mode)} className="rounded-xl border border-line bg-bg p-4 text-ink"><div className="rounded-lg bg-card p-4">
          <p className="font-semibold">Développé couché</p><p className="font-medium text-accent-ink">4 × 8 · 60 kg</p>
          <span className="mt-3 inline-block rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent">Commencer la séance</span></div></div></div>
    </div>
  );
}
