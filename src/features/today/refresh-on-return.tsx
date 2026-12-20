"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const STALE_AFTER = 5 * 60 * 1000;

/**
 * L'app installée reste ouverte des heures en arrière-plan. Au retour, la page est relue :
 * la salutation, la date et la lune sont celles du moment.
 */
export function RefreshOnReturn() {
  const router = useRouter();

  useEffect(() => {
    let hiddenAt: number | null = null;
    function onVisibilityChange() {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt !== null && Date.now() - hiddenAt >= STALE_AFTER) router.refresh();
      hiddenAt = null;
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [router]);

  return null;
}
