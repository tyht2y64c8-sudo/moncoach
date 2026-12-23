"use client";
import { useActionState, useRef, useState, startTransition } from "react";
import type { ActionResult } from "@/lib/types";

type Action = (prev: ActionResult, data: FormData) => Promise<ActionResult>;

/** Formulaire avec message de retour. Conserve la saisie en cas d'erreur. */
export function ActionForm({ action, children, submit = "Enregistrer", confirm, reset, danger, quiet, className = "space-y-4" }: {
  action: Action; children?: React.ReactNode; submit?: string; confirm?: string; reset?: boolean; danger?: boolean; quiet?: boolean; className?: string;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, dispatch, pending] = useActionState(async (prev: ActionResult, data: FormData) => {
    try {
      const result = await action(prev, data);
      if (result?.ok && reset) ref.current?.reset();
      return result ?? {};
    } catch (e) {
      // Les redirections de Next.js passent par une exception : on les laisse remonter.
      if (e && typeof e === "object" && "digest" in e && String(e.digest).startsWith("NEXT_")) throw e;
      return { error: "Connexion impossible. Vérifie ton réseau et réessaie." };
    }
  }, {});
  return (
    <form ref={ref} className={className} onSubmit={(e) => {
      e.preventDefault();
      if (confirm && !window.confirm(confirm)) return;
      const data = new FormData(e.currentTarget);
      startTransition(() => dispatch(data));
    }}>
      {children}
      <button className={danger ? "btn-2 text-bad" : quiet ? "btn-2" : "btn"} disabled={pending}>{pending ? "Un instant…" : submit}</button>
      <div aria-live="polite">
        {state.error && <p className="text-sm text-bad">{state.error}</p>}
        {state.ok && <p className="text-sm text-good">{state.ok}</p>}
        {state.link && <ShareLink link={state.link} />}
      </div>
    </form>
  );
}

function ShareLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  const text = `Voici ton lien d'accès personnel (valable 7 jours) : ${link}`;
  return (
    <div className="mt-3 space-y-2 rounded-lg border border-line p-3">
      <input className="field text-sm" readOnly value={link} aria-label="Lien d'accès" onFocus={(e) => e.currentTarget.select()} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-2" onClick={async () => { await navigator.clipboard.writeText(link); setCopied(true); }}>
          {copied ? "Copié" : "Copier le lien"}
        </button>
        <a className="btn-2" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text)}`}>WhatsApp</a>
        <a className="btn-2" href={`mailto:?subject=${encodeURIComponent("Ton accès")}&body=${encodeURIComponent(text)}`}>Email</a>
      </div>
    </div>
  );
}

export function Field({ label, hint, ...props }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input className="field" {...props} />
      {hint && <span className="mt-1 block text-sm text-mute">{hint}</span>}
    </label>
  );
}
export function Area({ label, hint, ...props }: { label: string; hint?: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <textarea className="field" rows={3} {...props} />
      {hint && <span className="mt-1 block text-sm text-mute">{hint}</span>}
    </label>
  );
}
