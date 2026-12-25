"use client";

import { useEffect } from "react";
import { keepOpen, noteSeen } from "./lock-store";

const EVERY_MS = 60_000;

/**
 * Compte le temps passé hors de l'app, dans tous les écrans. Tant qu'elle est affichée, le journal
 * reste ouvert. Dès qu'elle passe en arrière-plan, ses pages sont voilées : ni l'aperçu du
 * sélecteur d'apps ni le retour ne montrent une page qui aurait dû se refermer.
 */
export function LockKeeper() {
  useEffect(() => {
    const root = document.documentElement;
    function look() {
      const away = document.visibilityState === "hidden";
      noteSeen();
      void keepOpen();
      root.toggleAttribute("data-away", away);
    }
    function tick() {
      if (document.visibilityState === "hidden") return;
      noteSeen();
      void keepOpen();
    }

    tick();
    const timer = setInterval(tick, EVERY_MS);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
      root.removeAttribute("data-away");
    };
  }, []);
  return null;
}
