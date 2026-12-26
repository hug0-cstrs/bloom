"use client";

import { cn } from "cn";
import { PencilIcon, PlusIcon } from "lucide-react";
import { startTransition, useId, useOptimistic, useRef, useState, type FormEvent } from "react";
import { BloomCard } from "@/components/bloom/card";
import { CheckCircle } from "@/components/bloom/check-circle";
import { EmptyState } from "@/components/bloom/layout";
import { UndoNotice } from "@/components/bloom/undo-notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { succeeds } from "@/lib/notify";
import { useRemoval } from "@/lib/use-removal";
import { addItems, checkItem, removeItems } from "./actions";
import { AISLE_LABELS, AISLES, suggestAisle } from "./aisles";
import { ItemSheet } from "./item-sheet";
import { MAX_LABEL, type ShoppingItem } from "./schemas";

const plural = (count: number) => `${count} article${count > 1 ? "s" : ""}`;

type Change = { add: ShoppingItem } | { id: string; checkedAt: string | null };

/** La liste par rayon. Un article coché reste à sa place, barré, jusqu'à ce qu'on le retire. */
export function ShoppingList({ items }: { items: ShoppingItem[] }) {
  const [sheet, setSheet] = useState<{ item: ShoppingItem | null; open: boolean }>({
    item: null,
    open: false,
  });
  const [shown, change] = useOptimistic(items, (current, next: Change) =>
    "add" in next
      ? [...current, next.add]
      : current.map((item) =>
          item.id === next.id ? { ...item, checkedAt: next.checkedAt } : item,
        ),
  );
  const { removed, pending, remove, undo } = useRemoval<ShoppingItem[]>({
    onRemove: (gone) => removeItems({ ids: gone.map(({ id }) => id) }),
    onRestore: (gone) => addItems({ items: gone }),
  });
  const checked = shown.filter(({ checkedAt }) => checkedAt !== null);

  /** Vrai si l'article est bien gardé. */
  function add(label: string): Promise<boolean> {
    const item = { id: crypto.randomUUID(), label, aisle: suggestAisle(label) };
    return new Promise((resolve) =>
      startTransition(async () => {
        change({ add: { ...item, checkedAt: null, createdAt: "" } });
        resolve(await succeeds(addItems({ items: [item] })));
      }),
    );
  }

  function check(id: string, next: boolean) {
    startTransition(async () => {
      change({ id, checkedAt: next ? "maintenant" : null });
      await succeeds(checkItem({ id, checked: next }));
    });
  }

  return (
    <>
      <UndoNotice
        text={removed && `${plural(removed.length)} retiré${removed.length > 1 ? "s" : ""}.`}
        pending={pending}
        onUndo={removed ? undo : undefined}
      />
      <div className="space-y-6">
        <AddItem onAdd={add} />
        {shown.length === 0 ? (
          <BloomCard>
            <EmptyState
              title="Rien à acheter"
              description="Écris un article : Bloom le range dans son rayon. Tes recettes peuvent aussi remplir la liste."
              illustration="inspiration-tasse"
            />
          </BloomCard>
        ) : (
          <div className="grid items-start gap-x-3 gap-y-6 lg:grid-cols-2">
            {AISLES.map((aisle) => {
              const inAisle = shown.filter((item) => item.aisle === aisle);
              if (inAisle.length === 0) return null;
              return (
                <section key={aisle} aria-labelledby={`rayon-${aisle}`}>
                  <h2 id={`rayon-${aisle}`} className="font-sans type-overline">
                    {AISLE_LABELS[aisle]}
                  </h2>
                  <BloomCard className="mt-3 py-2 pr-2">
                    <ul className="divide-y divide-border/60">
                      {inAisle.map((item) => (
                        <ItemRow
                          key={item.id}
                          item={item}
                          onCheck={(next) => check(item.id, next)}
                          onEdit={() => setSheet({ item, open: true })}
                        />
                      ))}
                    </ul>
                  </BloomCard>
                </section>
              );
            })}
          </div>
        )}
        {checked.length > 0 && (
          <Button
            variant="outline"
            size="lg"
            disabled={pending}
            onClick={() => remove(checked)}
            className="w-full bg-card"
          >
            {checked.length > 1
              ? `Retirer les ${checked.length} articles cochés`
              : "Retirer l'article coché"}
          </Button>
        )}
      </div>
      <ItemSheet
        {...sheet}
        onOpenChange={(open) => setSheet((current) => ({ ...current, open }))}
        onRemove={(item) => remove([item])}
      />
    </>
  );
}

/** Le champ garde le curseur : on écrit souvent plusieurs articles d'affilée. */
function AddItem({ onAdd }: { onAdd: (label: string) => Promise<boolean> }) {
  const fieldId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [label, setLabel] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = label.trim();
    input.current?.focus();
    if (!typed) return;
    setLabel("");
    // Pas enregistré : le texte revient, sauf si elle écrit déjà la suite.
    if (!(await onAdd(typed))) setLabel((current) => current || typed);
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <Label htmlFor={fieldId}>Ajouter un article</Label>
      <div className="flex gap-2">
        <Input
          ref={input}
          id={fieldId}
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          maxLength={MAX_LABEL}
          autoComplete="off"
          enterKeyHint="done"
          className="bg-card"
        />
        <Button type="submit" size="icon-lg" aria-label="Ajouter à la liste" className="size-12">
          <PlusIcon aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}

function ItemRow({
  item: { label, checkedAt, createdAt },
  onCheck,
  onEdit,
}: {
  item: ShoppingItem;
  onCheck: (checked: boolean) => void;
  onEdit: () => void;
}) {
  // Pas encore enregistré : la base ne le connaît pas, il ne se coche pas encore.
  const saving = createdAt === "";
  return (
    <li className="flex items-center gap-1">
      <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2">
        <CheckCircle checked={checkedAt !== null} onCheckedChange={onCheck} disabled={saving} />
        <span
          className={cn(
            "min-w-0 wrap-anywhere",
            checkedAt !== null && "text-muted-foreground line-through",
          )}
        >
          {label}
        </span>
      </label>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Modifier : ${label}`}
        aria-haspopup="dialog"
        disabled={saving}
        onClick={onEdit}
        className="text-muted-foreground"
      >
        <PencilIcon aria-hidden="true" className="size-4" />
      </Button>
    </li>
  );
}
