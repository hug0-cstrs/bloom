"use client";

import { MessageScreen } from "@/components/bloom/message-screen";
import { Button } from "@/components/ui/button";

/** Erreur hors de l'app : connexion, inscription, confidentialité. */
export default function RootError({ retry }: { retry: () => void }) {
  return (
    <MessageScreen
      title="La bougie s'est éteinte"
      action={
        <Button size="lg" onClick={() => retry()}>
          Réessayer
        </Button>
      }
    >
      Cette page n&apos;a pas pu s&apos;ouvrir. Réessaie dans un instant.
    </MessageScreen>
  );
}
