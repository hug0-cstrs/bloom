"use client";

import { cn } from "cn";
import { ShoppingBasketIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CheckCircle } from "@/components/bloom/check-circle";
import { FormSheet } from "@/components/bloom/form-sheet";
import { Button } from "@/components/ui/button";
import { OFFLINE } from "@/lib/notify";
import { addItems } from "./actions";
import { itemKey, suggestAisle } from "./aisles";
import { MAX_ITEMS, MAX_LABEL } from "./schemas";

/** Une recette à préparer, et combien de fois. */
export type ToBuy = { id: string; title: string; times: number; ingredients: string[] };

type FormProps = {
  recipes: ToBuy[];
  /** Les articles déjà dans la liste. */
  listed: string[];
};

/** Bouton et feuille : choisir, parmi les ingrédients, ceux qui manquent. */
export function AddIngredients({ className, ...props }: FormProps & { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn("bg-card", className)}
      >
        <ShoppingBasketIcon aria-hidden="true" />
        Ajouter aux courses
      </Button>
      <FormSheet
        open={open}
        onOpenChange={setOpen}
        title="Ajouter aux courses"
        description="Décoche ce que tu as déjà."
      >
        <IngredientsForm onDone={() => setOpen(false)} {...props} />
      </FormSheet>
    </>
  );
}

function IngredientsForm({ recipes, listed, onDone }: FormProps & { onDone: () => void }) {
  // Les mêmes identifiants à chaque essai : après une coupure, rien n'est en double.
  const [groups] = useState(() => {
    const known = new Map(listed.map((label) => [itemKey(label), label]));
    return recipes.map(({ id, title, times, ingredients }) => ({
      id,
      title,
      times,
      lines: ingredients.map((text) => ({
        id: crypto.randomUUID(),
        label: text.slice(0, MAX_LABEL),
        already: known.get(itemKey(text)),
      })),
    }));
  });
  const lines = groups.flatMap((group) => group.lines);
  // Ce qui est déjà dans la liste n'est pas coché d'avance.
  const [chosen, setChosen] = useState(
    () => new Set(lines.filter(({ already }) => !already).map(({ id }) => id)),
  );
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const count = chosen.size;

  function save() {
    if (count > MAX_ITEMS) {
      setError(`Choisis ${MAX_ITEMS} articles au plus.`);
      return;
    }
    setError("");
    startTransition(async () => {
      const items = lines
        .filter(({ id }) => chosen.has(id))
        .map(({ id, label }) => ({ id, label, aisle: suggestAisle(label) }));
      const result = await addItems({ items }).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast.success(count > 1 ? `${count} articles ajoutés.` : "Article ajouté.");
      onDone();
    });
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`courses-${group.id}`}>
          <h3
            id={`courses-${group.id}`}
            className="font-sans text-[0.9375rem] font-semibold wrap-anywhere"
          >
            {group.title}{" "}
            {group.times > 1 && (
              <span className="font-normal text-muted-foreground">· {group.times} repas</span>
            )}
          </h3>
          <ul className="mt-1 divide-y divide-border/60">
            {group.lines.map(({ id, label, already }) => (
              <li key={id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
                  <CheckCircle
                    checked={chosen.has(id)}
                    onCheckedChange={(next) =>
                      setChosen((current) => {
                        const copy = new Set(current);
                        if (next) copy.add(id);
                        else copy.delete(id);
                        return copy;
                      })
                    }
                  />
                  <span className="min-w-0 wrap-anywhere">
                    {label}
                    {already && (
                      <span className="block text-sm text-muted-foreground">
                        Déjà dans ta liste{already !== label && ` : ${already}`}
                      </span>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <Button size="lg" disabled={pending || count === 0} onClick={save} className="w-full">
        {pending
          ? "Un instant…"
          : count === 0
            ? "Rien à ajouter"
            : `Ajouter ${count} article${count > 1 ? "s" : ""}`}
      </Button>
    </div>
  );
}
