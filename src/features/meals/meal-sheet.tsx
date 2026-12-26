"use client";

import { StarIcon } from "lucide-react";
import Link from "next/link";
import { useId, useState, useTransition, type FormEvent } from "react";
import { CHIP } from "@/components/bloom/choice";
import { FormSheet } from "@/components/bloom/form-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatLongFr } from "@/lib/dates";
import { OFFLINE } from "@/lib/notify";
import { saveMeal } from "./actions";
import { matchRecipes, MAX_TITLE, type Meal, type RecipeName } from "./logic";

/** Le créneau touché, et le repas qui s'y trouve déjà. */
export type MealTarget = Pick<Meal, "date" | "slot"> & { meal: Meal | null };

type FormProps = { recipes: RecipeName[]; onRemove: (meal: Meal) => void };

export function MealSheet({
  open,
  onOpenChange,
  target,
  ...form
}: FormProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: MealTarget | null;
}) {
  const day = target ? formatLongFr(target.date) : "";
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={target ? `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${target.slot}` : ""}
      description="Un plat, des restes, un dîner dehors : écris ce que tu veux."
    >
      {target && <MealForm target={target} onDone={() => onOpenChange(false)} {...form} />}
    </FormSheet>
  );
}

function MealForm({
  target: { date, slot, meal },
  recipes,
  onDone,
  onRemove,
}: FormProps & { target: MealTarget; onDone: () => void }) {
  const fieldId = useId();
  const [title, setTitle] = useState(meal?.title ?? "");
  const [recipeId, setRecipeId] = useState(meal?.recipeId ?? null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const chosen = recipes.find(({ id }) => id === recipeId);
  const proposed = chosen ? [chosen] : matchRecipes(recipes, title);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setError(recipes.length ? "Écris un plat, ou choisis une recette." : "Écris un plat.");
      return;
    }
    setError("");
    startTransition(async () => {
      const result = await saveMeal({ date, slot, title, recipeId }).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      onDone();
    });
  }

  return (
    <form onSubmit={save} noValidate className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-title`}>Au menu</Label>
        <Input
          id={`${fieldId}-title`}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            // Un autre texte n'est plus cette recette.
            setRecipeId(null);
          }}
          maxLength={MAX_TITLE}
          autoComplete="off"
          enterKeyHint="done"
          aria-describedby={`${fieldId}-error`}
        />
      </div>

      {recipes.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Tes plats préférés peuvent devenir des{" "}
          <Link href="/maison/recettes" className="font-semibold text-foreground underline">
            recettes
          </Link>
          , à reprendre d&apos;un toucher.
        </p>
      ) : (
        proposed.length > 0 && (
          <fieldset className="min-w-0">
            <legend className="mb-3 text-sm font-semibold">
              {chosen ? "Recette choisie" : "Tes recettes"}
            </legend>
            <ToggleGroup
              value={recipeId ? [recipeId] : []}
              onValueChange={(value) => {
                // Toucher la recette choisie la retire, et laisse le texte.
                const next = recipes.find(({ id }) => id !== recipeId && value.includes(id));
                setRecipeId(next?.id ?? null);
                if (next) setTitle(next.title);
              }}
              className="flex w-full flex-wrap gap-2"
            >
              {proposed.map((recipe) => (
                <ToggleGroupItem
                  key={recipe.id}
                  value={recipe.id}
                  className={`${CHIP} max-w-full gap-1.5`}
                >
                  {recipe.favorite && <StarIcon aria-hidden="true" className="fill-current" />}
                  <span className="truncate">{recipe.title}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </fieldset>
        )
      )}

      <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <div className="space-y-3">
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Un instant…" : "Enregistrer"}
        </Button>
        {/* Sans question : « Annuler » rend le repas. */}
        {meal && (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            disabled={pending}
            onClick={() => {
              onDone();
              onRemove(meal);
            }}
            className="w-full text-destructive"
          >
            Retirer ce repas
          </Button>
        )}
      </div>
    </form>
  );
}
