import { useEffect } from "react";
import type { Autosaver } from "./autosaver";

/** Envoie ce qui attend dès que c'est utile : retour du réseau, app quittée, écran fermé. */
export function useAutosave(saver: Pick<Autosaver<unknown>, "flush" | "resume" | "stop">) {
  useEffect(() => {
    const flush = () => void saver.flush();
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    saver.resume();
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", flushWhenHidden);
      void saver.stop();
    };
  }, [saver]);
}
