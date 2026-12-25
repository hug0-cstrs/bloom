"use client";

import { useEffect } from "react";
import { nextThemeChange, themeAt, type ThemeChoice } from "@/lib/theme-choice";
import { fadeTo, showTheme } from "@/lib/themes";

/**
 * Nuit automatique d'un écran resté ouvert : le thème change à 21 h et à 6 h. Une app en arrière-plan
 * n'a pas d'horloge fiable, l'heure est donc relue à chaque retour.
 */
export function NightKeeper({ theme, autoNight, timeZone }: ThemeChoice) {
  useEffect(() => {
    if (!autoNight) return;
    let timer: ReturnType<typeof setTimeout>;

    function check() {
      clearTimeout(timer);
      if (document.hidden) return;
      const now = new Date();
      const wanted = themeAt({ theme, autoNight, timeZone }, now);
      if (document.documentElement.dataset.theme !== wanted) fadeTo(() => showTheme(wanted));
      timer = setTimeout(check, nextThemeChange(now, timeZone).getTime() - now.getTime());
    }

    check();
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [theme, autoNight, timeZone]);

  return null;
}
