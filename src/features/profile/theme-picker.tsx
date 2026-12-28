"use client";

import { CheckIcon } from "lucide-react";
import { useId, useState } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import { Illustration } from "@/components/bloom/illustration";
import { Switch } from "@/components/ui/switch";
import { OFFLINE } from "@/lib/notify";
import { isNight, themeAt, type ThemeChoice } from "@/lib/theme-choice";
import { fadeTo, showTheme, themeLabel, THEMES, type ThemeId } from "@/lib/themes";
import { updateTheme } from "./actions";

export function ThemePicker({
  current,
  onChange,
  hideLegend = false,
}: {
  current: ThemeChoice;
  /** Appelé une fois le choix enregistré. */
  onChange?: (choice: ThemeChoice) => void;
  /** Dans une feuille, le titre dit déjà « Thème ». */
  hideLegend?: boolean;
}) {
  const id = useId();
  const [choice, setChoice] = useState(current);
  // Relue à chaque geste : le panneau peut rester ouvert à l'approche de 21 h.
  const [now, setNow] = useState(() => new Date());

  function show(next: ThemeChoice) {
    const instant = new Date();
    const shown = themeAt(next, instant);
    const change = () => {
      setChoice(next);
      setNow(instant);
    };
    // Choisir le thème du jour en pleine nuit ne change rien à l'écran : pas de fondu.
    if (shown === document.documentElement.dataset.theme) change();
    else {
      fadeTo(() => {
        flushSync(change);
        showTheme(shown);
      });
    }
  }

  async function save(change: { theme: ThemeId } | { autoNight: boolean }) {
    const previous = choice;
    const next = { ...choice, ...change };
    show(next);
    const result = await updateTheme(change).catch(() => null);
    if (result?.ok) {
      onChange?.(next);
      return;
    }
    show(previous);
    toast.error(result?.error ?? OFFLINE);
  }

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className={hideLegend ? "sr-only" : "type-overline text-muted-foreground"}>
          {choice.autoNight ? "Thème de la journée" : "Thème"}
        </legend>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {THEMES.map(({ id: theme, label }) => (
            <label key={theme} className="group cursor-pointer text-center text-xs font-semibold">
              <input
                type="radio"
                name="theme"
                value={theme}
                checked={choice.theme === theme}
                onChange={() => save({ theme })}
                className="peer sr-only"
              />
              <ThemePreview id={theme} selected={choice.theme === theme} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <div className="flex min-h-11 items-center justify-between gap-4">
          <label htmlFor={id} className="flex-1 cursor-pointer">
            <span className="block text-base">Nuit automatique</span>
            <span className="block text-sm text-muted-foreground">Nuit étoilée de 21 h à 6 h</span>
          </label>
          <Switch
            id={id}
            checked={choice.autoNight}
            onCheckedChange={(autoNight) => save({ autoNight })}
          />
        </div>
        <p role="status" className="mt-2 text-sm text-muted-foreground empty:hidden">
          {nightNote(choice, now)}
        </p>
      </div>
    </div>
  );
}

/** Ce que l'écran ne montre pas de lui-même. */
function nightNote({ theme, autoNight, timeZone }: ThemeChoice, now: Date): string {
  if (!autoNight) return "";
  if (theme === "nuit-etoilee") return "Avec Nuit étoilée le jour aussi, rien ne change à 21 h.";
  return isNight(now, timeZone) ? `C'est la nuit : ${themeLabel(theme)} revient à 6 h.` : "";
}

/** Miniature avec l'aquarelle et les vrais tokens du thème : `data-theme` les redéfinit ici. */
function ThemePreview({ id, selected }: { id: ThemeId; selected: boolean }) {
  return (
    <span className="relative mb-2 block rounded-2xl ring-ring ring-offset-2 ring-offset-popover group-has-checked:ring-2 group-has-focus-visible:outline-2 group-has-focus-visible:outline-offset-4">
      <span
        aria-hidden="true"
        data-theme={id}
        className="relative flex aspect-4/5 flex-col justify-end gap-1.5 overflow-hidden rounded-2xl border border-border bg-page p-2"
      >
        <Illustration
          name={`entete-${id}`}
          sizes="120px"
          // En `async`, Chrome se fige parfois au changement de thème, animations réduites.
          decoding="sync"
          className="absolute inset-x-0 top-0 h-3/5 mask-b-from-50% mask-b-to-100% object-cover object-[72%_70%]"
        />
        {[0, 1].map((row) => (
          <span key={row} className="relative block space-y-1 rounded-lg bg-card p-1.5">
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
