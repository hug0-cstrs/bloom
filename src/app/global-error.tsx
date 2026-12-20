"use client";

import { MessageScreen } from "@/components/bloom/message-screen";
import { Button } from "@/components/ui/button";
import { DEFAULT_THEME } from "@/lib/themes";
import "./globals.css";

/** Dernier recours : remplace aussi le layout racine, donc ni police ni thème choisi. */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="fr" data-theme={DEFAULT_THEME}>
      <body>
        <title>Bloom</title>
        <MessageScreen
          title="La magie est en pause"
          action={
            <Button size="lg" onClick={() => retry()}>
              Réessayer
            </Button>
          }
        >
          Bloom n&apos;a pas pu s&apos;ouvrir. Tes données sont en sécurité.
        </MessageScreen>
      </body>
    </html>
  );
}
