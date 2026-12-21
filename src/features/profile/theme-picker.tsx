"use client";

import { CheckIcon } from "lucide-react";
import { useState } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import { showTheme, THEMES, type ThemeId } from "@/lib/themes";
import { updateTheme } from "./actions";

/** Fondu croisé de l'écran entier quand le navigateur sait le faire, sinon changement direct. */
function fadeTo(change: () => void) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || !document.startViewTransition) change();
  else document.startViewTransition(() => flushSync(change));
}

export function ThemePicker({
  current,
  onChange,
  hideLegend = false,
}: {
  current: ThemeId;
  /** Appelé une fois le thème enregistré. */
  onChange?: (theme: ThemeId) => void;
  /** Dans une feuille, le titre dit déjà « Thème ». */
  hideLegend?: boolean;
}) {
  const [selected, setSelected] = useState(current);

  function select(theme: ThemeId) {
    fadeTo(() => {
      setSelected(theme);
      showTheme(theme);
    });
  }

  async function choose(theme: ThemeId) {
    const previous = selected;
    select(theme);
    const result = await updateTheme({ theme }).catch(() => null);
    if (result?.ok) {
      onChange?.(theme);
      return;
    }
    select(previous);
    toast.error(result?.error ?? "Pas de connexion pour le moment. Réessaie dans un instant.");
  }

  return (
    <fieldset>
      <legend className={hideLegend ? "sr-only" : "type-overline text-muted-foreground"}>
        Thème
      </legend>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {THEMES.map(({ id, label }) => (
          <label key={id} className="group cursor-pointer text-center text-xs font-semibold">
            <input
              type="radio"
              name="theme"
              value={id}
              checked={selected === id}
              onChange={() => choose(id)}
              className="peer sr-only"
            />
            <ThemePreview id={id} selected={selected === id} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Miniature dessinée avec les vrais tokens du thème : `data-theme` les redéfinit ici. */
function ThemePreview({ id, selected }: { id: ThemeId; selected: boolean }) {
  return (
    <span className="relative mb-2 block rounded-2xl ring-ring ring-offset-2 ring-offset-popover group-has-checked:ring-2 group-has-focus-visible:outline-2 group-has-focus-visible:outline-offset-4">
      <span
        aria-hidden="true"
        data-theme={id}
        className="flex aspect-4/5 flex-col justify-end gap-1.5 overflow-hidden rounded-2xl border border-border bg-page p-2"
      >
        <span className="mb-auto ml-auto size-3.5 rounded-full bg-gold" />
        {[0, 1].map((row) => (
          <span key={row} className="block space-y-1 rounded-lg bg-card p-1.5">
            <span className="block h-1 w-4/5 rounded-full bg-foreground/70" />
            <span className="block h-1 w-1/2 rounded-full bg-muted-foreground/60" />
          </span>
        ))}
      </span>
      {selected && (
        <span className="absolute top-1.5 left-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <CheckIcon className="size-3" />
        </span>
      )}
    </span>
  );
}
