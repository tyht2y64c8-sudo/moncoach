"use client";

/** Incline la carte qu'il contient vers la souris (au doigt, elle bougerait pendant le défilement). */
export function Tilt({ children }: { children: React.ReactNode }) {
  const set = (el: HTMLElement, x: number, y: number) => {
    el.style.setProperty("--ry", `${(x - 0.5) * 14}deg`); el.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
    el.style.setProperty("--mx", `${x * 100}%`); el.style.setProperty("--my", `${y * 100}%`);
  };
  const reset = (e: React.PointerEvent<HTMLDivElement>) => { for (const p of ["--rx", "--ry", "--mx", "--my"]) e.currentTarget.style.removeProperty(p); };
  return (
    <div className="tilt" onPointerLeave={reset} onPointerCancel={reset} onPointerMove={(e) => {
      if (e.pointerType !== "mouse") return;
      const r = e.currentTarget.getBoundingClientRect(); set(e.currentTarget, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    }}>{children}</div>
  );
}

/** Disque calibré qui pivote, aux couleurs de l'application. Purement décoratif. */
export function Disc({ size }: { size: number }) {
  return (
    <span aria-hidden className="disc3d" style={{ "--d": `${size}px` } as React.CSSProperties}><span>
      <i className="face back" style={{ "--z": -4 } as React.CSSProperties}><b>25</b></i>
      {[-3, -2, -1, 0, 1, 2, 3].map((z) => <i key={z} style={{ "--z": z } as React.CSSProperties} />)}
      <i className="face" style={{ "--z": 4 } as React.CSSProperties}><b>25</b></i>
    </span></span>
  );
}
