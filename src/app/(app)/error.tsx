"use client";

import { EmptyState } from "@/components/bloom/layout";
import { Button } from "@/components/ui/button";

/** Le détail de l'erreur reste côté serveur : rien de technique à l'écran. */
export default function AppError({ retry }: { retry: () => void }) {
  return (
    <EmptyState
      className="min-h-[70dvh] justify-center"
      illustration="bougie-eteinte"
      title="La bougie s'est éteinte"
      description="Cette page n'a pas pu s'ouvrir. Tes données sont en sécurité."
      action={
        <Button size="lg" onClick={() => retry()}>
          Réessayer
        </Button>
      }
    />
  );
}
