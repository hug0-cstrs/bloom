import type { ReactNode } from "react";
import { PageBackdrop } from "@/components/bloom/layout";
import { Toaster } from "@/components/ui/sonner";

/** Écrans plein écran, sans barre d'onglets ni menu : le lecteur de routine. */
export default function FocusLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PageBackdrop />
      <main id="contenu" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <Toaster />
    </>
  );
}
