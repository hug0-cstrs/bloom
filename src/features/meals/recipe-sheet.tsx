"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/bloom/confirm-delete";
import { FormSheet } from "@/components/bloom/form-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/actions";
import { OFFLINE } from "@/lib/notify";
import { deleteRecipe, saveRecipe } from "./actions";
import { MAX_INGREDIENTS, MAX_PREPARATION, MAX_TITLE, type Recipe } from "./logic";

type FormProps = {
  /** `null` : une nouvelle recette. */
  recipe: Recipe | null;
  /** Une fois la recette supprimée. Inutile à la création. */
  onDeleted?: () => void;
};

export function RecipeSheet({
  open,
  onOpenChange,
  ...form
}: FormProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={form.recipe ? "Modifier la recette" : "Nouvelle recette"}
      description="Un nom suffit, le reste peut attendre."
    >
      <RecipeForm onDone={() => onOpenChange(false)} {...form} />
    </FormSheet>
  );
}

function RecipeForm({ recipe, onDone, onDeleted }: FormProps & { onDone: () => void }) {
  const fieldId = useId();
  // Le même identifiant à chaque essai : après une coupure, la recette n'est pas en double.
  const [id] = useState(() => recipe?.id ?? crypto.randomUUID());
  const [title, setTitle] = useState(recipe?.title ?? "");
  const [ingredients, setIngredients] = useState(recipe?.ingredients ?? "");
  const [preparation, setPreparation] = useState(recipe?.preparation ?? "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  /** Lance une action, puis referme la feuille avec un message. */
  function run(action: () => Promise<ActionResult>, done: string, then?: () => void) {
    setError("");
    startTransition(async () => {
      const result = await action().catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast.success(done);
      onDone();
      then?.();
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setError("Donne un nom à ta recette.");
      return;
    }
    run(
      () => saveRecipe({ id, title, ingredients, preparation }),
      recipe ? "Recette enregistrée." : "Recette ajoutée.",
    );
  }

  return (
    <form onSubmit={save} noValidate className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-title`}>Nom</Label>
        <Input
          id={`${fieldId}-title`}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={MAX_TITLE}
          autoComplete="off"
          enterKeyHint="done"
          aria-describedby={`${fieldId}-error`}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-ingredients`}>Ingrédients</Label>
        <Textarea
          id={`${fieldId}-ingredients`}
          value={ingredients}
          onChange={(event) => setIngredients(event.target.value)}
          maxLength={MAX_INGREDIENTS}
          aria-describedby={`${fieldId}-lines`}
          className="max-h-60 min-h-28"
        />
        <p id={`${fieldId}-lines`} className="text-sm text-muted-foreground">
          Un par ligne.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-preparation`}>Préparation</Label>
        <Textarea
          id={`${fieldId}-preparation`}
          value={preparation}
          onChange={(event) => setPreparation(event.target.value)}
          maxLength={MAX_PREPARATION}
          className="max-h-80 min-h-28"
        />
      </div>

      <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <div className="space-y-3">
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Un instant…" : recipe ? "Enregistrer" : "Ajouter la recette"}
        </Button>
        {recipe && (
          <ConfirmDelete
            name={recipe.title}
            label="Supprimer la recette"
            consequence="Les repas déjà prévus gardent leur nom."
            pending={pending}
            onConfirm={() => run(() => deleteRecipe({ id }), "Recette supprimée.", onDeleted)}
          />
        )}
      </div>
    </form>
  );
}
