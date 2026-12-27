"use client";

import { useEffect } from "react";
import { copiedAt, tellServiceWorker } from "@/lib/offline-copy";

export function SaveCopies({ stamp }: { stamp: string | null }) {
  useEffect(() => {
    // En développement, les fichiers changent sans changer de nom.
    if (process.env.NODE_ENV === "production" && copiedAt === null) {
      void tellServiceWorker("save-copies");
    }
  }, [stamp]);
  return null;
}

/** Sur les écrans sans compte : une session finie, même ailleurs, ne laisse rien ici. */
export function ForgetCopies() {
  useEffect(() => {
    void tellServiceWorker("forget-copies");
  }, []);
  return null;
}
