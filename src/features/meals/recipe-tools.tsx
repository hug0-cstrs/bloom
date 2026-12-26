"use client";

import { cn } from "cn";
import { PencilIcon, PlusIcon, StarIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { startTransition, useOptimistic, useState } from "react";
import { Button } from "@/components/ui/button";
import { succeeds } from "@/lib/notify";
import { setFavoriteRecipe } from "./actions";
import type { Recipe, RecipeName } from "./logic";
import { RecipeSheet } from "./recipe-sheet";

export function AddRecipe() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="lg" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <PlusIcon aria-hidden="true" />
        Ajouter une recette
      </Button>
      <RecipeSheet open={open} onOpenChange={setOpen} recipe={null} />
    </>
  );
}

export function EditRecipe({ recipe }: { recipe: Recipe }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Modifier la recette"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="bg-glass shadow-soft backdrop-blur-xl"
      >
        <PencilIcon aria-hidden="true" className="size-4.5" />
      </Button>
      <RecipeSheet
        open={open}
        onOpenChange={setOpen}
        recipe={recipe}
        // Sa page n'existe plus : le retour ne doit pas y ramener.
        onDeleted={() => router.replace("/maison/recettes")}
      />
    </>
  );
}

export function FavoriteRecipe({
  recipe: { id, title, favorite },
  className,
}: {
  recipe: RecipeName;
  className?: string;
}) {
  const [shown, show] = useOptimistic(favorite);
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-pressed={shown}
      aria-label={`Recette favorite : ${title}`}
      onClick={() =>
        startTransition(async () => {
          show(!shown);
          await succeeds(setFavoriteRecipe({ id, favorite: !shown }));
        })
      }
      className={className}
    >
      <StarIcon aria-hidden="true" strokeWidth={1.75} className={cn(shown && "fill-gold")} />
    </Button>
  );
}
