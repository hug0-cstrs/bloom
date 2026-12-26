"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { CHIP, pickOne } from "@/components/bloom/choice";
import { FormSheet } from "@/components/bloom/form-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { OFFLINE } from "@/lib/notify";
import { saveChore } from "./actions";
import { EVERY, EVERY_LABELS, MAX_TITLE, type Chore, type Every } from "./logic";

type FormProps = {
  /** `null` : une nouvelle tâche. */
  chore: Chore | null;
  onRemove: (chore: Chore) => void;
};

export function ChoreSheet({
  open,
  onOpenChange,
  ...form
}: FormProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={form.chore ? "Modifier la tâche" : "Nouvelle tâche"}
      description="Elle revient toute seule, sans jamais être en retard."
    >
      <ChoreForm onDone={() => onOpenChange(false)} {...form} />
    </FormSheet>
  );
}

function ChoreForm({ chore, onDone, onRemove }: FormProps & { onDone: () => void }) {
  const fieldId = useId();
  // Le même identifiant à chaque essai : après une coupure, la tâche n'est pas en double.
  const [id] = useState(() => chore?.id ?? crypto.randomUUID());
  const [title, setTitle] = useState(chore?.title ?? "");
  const [every, setEvery] = useState<Every>(chore?.every ?? "semaine");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setError("Donne un nom à ta tâche.");
      return;
    }
    setError("");
    startTransition(async () => {
      const result = await saveChore({ id, title, every }).catch(() => null);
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
        <Label htmlFor={`${fieldId}-title`}>Tâche</Label>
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
      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">Elle revient</legend>
        <ToggleGroup
          value={[every]}
          onValueChange={pickOne(every, setEvery)}
          className="flex w-full flex-wrap gap-2"
        >
          {EVERY.map((value) => (
            <ToggleGroupItem key={value} value={value} className={CHIP}>
              {EVERY_LABELS[value]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </fieldset>
      <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <div className="space-y-3">
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Un instant…" : chore ? "Enregistrer" : "Ajouter la tâche"}
        </Button>
        {chore && (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            disabled={pending}
            onClick={() => {
              onDone();
              onRemove(chore);
            }}
            className="w-full text-destructive"
          >
            Supprimer la tâche
          </Button>
        )}
      </div>
    </form>
  );
}
