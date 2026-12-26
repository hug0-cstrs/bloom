"use client";

import { PencilIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { UniverseInput } from "./schemas";
import { UniverseSheet } from "./universe-sheet";

/** Bouton de la page d'un univers : nom, phrase, couleur, aquarelle, ou suppression. */
export function EditUniverse({ universe }: { universe: UniverseInput }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Modifier l'univers"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="bg-glass shadow-soft backdrop-blur-xl"
      >
        <PencilIcon aria-hidden="true" className="size-4.5" />
      </Button>
      <UniverseSheet
        open={open}
        onOpenChange={setOpen}
        universe={universe}
        // Sa page n'existe plus : le retour ne doit pas y ramener.
        onDeleted={() => router.replace("/univers")}
      />
    </>
  );
}
