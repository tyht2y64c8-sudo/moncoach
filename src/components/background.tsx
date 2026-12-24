"use client";
import { useState } from "react";
import { deleteBackground, saveBackground } from "@/app/athlete-actions";
import { ActionForm } from "./form";

/** Photo de fond affichée derrière toutes les pages d'un espace. */
export function Photo({ photo }: { photo: { src: string; veil: number } | null }) {
  return photo && <div aria-hidden className="photo" style={{ backgroundImage: `url("${photo.src}")`, "--dim": photo.veil / 100 } as React.CSSProperties} />;
}

/** Choix de la photo de fond : réduite dans le téléphone avant l'envoi, sans ses données de localisation. */
export function BackgroundPicker({ src, veil, coach }: { src: string | null; veil: number; coach?: boolean }) {
  const [image, setImage] = useState("");
  const [dim, setDim] = useState(veil);
  const [error, setError] = useState("");
  const pick = async (file?: File) => {
    if (!file) return;
    try {
      const img = await createImageBitmap(file);
      const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d")!;
      let data = "";
      for (const [max, quality] of [[1600, 0.82], [1400, 0.75], [1200, 0.65], [900, 0.6]]) {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * k); canvas.height = Math.round(img.height * k);
        ctx.fillStyle = "#09090b"; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        data = canvas.toDataURL("image/jpeg", quality).split(",")[1];
        if (data.length < 850_000) break;
      }
      if (data.length < 100 || data.length >= 850_000) throw new Error();
      setImage(data); setError("");
    } catch { setError("Cette photo n'est pas utilisable. Essaie-en une autre."); }
  };
  const shown = image ? `data:image/jpeg;base64,${image}` : src;
  return (
    <div className="space-y-4">
      <ActionForm action={async (p, d) => { const r = await saveBackground(p, d); if (r.ok) setImage(""); return r; }} submit="Enregistrer mon fond">
        <input type="hidden" name="image" value={image} />
        <label className="btn-2 cursor-pointer focus-within:outline-2">{shown ? "Changer de photo" : "Choisir une photo"}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
        {error && <p className="text-sm text-bad" role="alert">{error}</p>}
        {shown && <>
          <div role="img" aria-label="Aperçu de ton fond" className="relative h-72 w-40 overflow-hidden rounded-3xl border-4 border-field bg-cover bg-center" style={{ backgroundImage: `url("${shown}")` }}>
            <div className="absolute inset-0 bg-bg" style={{ opacity: dim / 100 }} />
            <div className="relative space-y-2 p-3"><p className="text-sm font-extrabold">Ta séance</p><div className="h-14 rounded-lg bg-card" /><div className="h-20 rounded-lg bg-card" /></div>
          </div>
          <label className="block"><span className="label">Photo plus visible ou texte plus lisible</span>
            <input type="range" name="veil" min={50} max={90} step={5} value={dim} onChange={(e) => setDim(Number(e.target.value))} className="h-11 w-full accent-accent" aria-valuetext={`Voile à ${dim} %`} />
            <span className="flex justify-between text-xs text-mute"><span>Photo visible</span><span>Texte lisible</span></span></label>
        </>}
      </ActionForm>
      {src && <ActionForm action={async (p, d) => { const r = await deleteBackground(p, d); if (r.ok) setImage(""); return r; }} submit="Retirer ma photo" danger />}
      <p className="text-sm text-mute">{coach ? "Toi seul vois cette photo. Tes élèves gardent leur propre fond." : "Toi seul vois cette photo, même ton coach ne la voit pas dans l'application."}</p>
    </div>
  );
}
