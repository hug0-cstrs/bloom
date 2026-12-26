"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { CHIP, pickOne } from "@/components/bloom/choice";
import { FormSheet } from "@/components/bloom/form-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { OFFLINE } from "@/lib/notify";
import { saveItem } from "./actions";
import { AISLE_LABELS, AISLES, suggestAisle } from "./aisles";
import { MAX_LABEL, type ShoppingItem } from "./schemas";

type FormProps = { onRemove: (item: ShoppingItem) => void };

export function ItemSheet({
  open,
  onOpenChange,
  item,
  onRemove,
}: FormProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: ShoppingItem | null;
}) {
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Modifier l'article"
      description="Le rayon est une proposition : choisis le tien."
    >
      {item && <ItemForm item={item} onDone={() => onOpenChange(false)} onRemove={onRemove} />}
    </FormSheet>
  );
}

function ItemForm({
  item,
  onDone,
  onRemove,
}: FormProps & { item: ShoppingItem; onDone: () => void }) {
  const fieldId = useId();
  const [label, setLabel] = useState(item.label);
  // Le rayon suit le nom, sauf si elle l'a choisi : ici, ou lors d'une modification précédente.
  const [chosen, setChosen] = useState(item.aisle === suggestAisle(item.label) ? null : item.aisle);
  const aisle = chosen ?? suggestAisle(label);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!label.trim()) {
      setError("Écris le nom de l'article.");
      return;
    }
    setError("");
    startTransition(async () => {
      const result = await saveItem({ id: item.id, label, aisle }).catch(() => null);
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
        <Label htmlFor={`${fieldId}-label`}>Article</Label>
        <Input
          id={`${fieldId}-label`}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          maxLength={MAX_LABEL}
          autoComplete="off"
          enterKeyHint="done"
          aria-describedby={`${fieldId}-error`}
        />
      </div>
      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold">Rayon</legend>
        <ToggleGroup
          value={[aisle]}
          onValueChange={pickOne(aisle, setChosen)}
          className="flex w-full flex-wrap gap-2"
        >
          {AISLES.map((value) => (
            <ToggleGroupItem key={value} value={value} className={CHIP}>
              {AISLE_LABELS[value]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </fieldset>
      <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <div className="space-y-3">
        <Button type="submit" size="lg" disabled={pending} className="w-full">
          {pending ? "Un instant…" : "Enregistrer"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          disabled={pending}
          onClick={() => {
            onDone();
            onRemove(item);
          }}
          className="w-full text-destructive"
        >
          Retirer de la liste
        </Button>
      </div>
    </form>
  );
}
