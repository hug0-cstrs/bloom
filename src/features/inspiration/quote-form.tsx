"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { OFFLINE } from "@/lib/notify";
import { saveQuote } from "./actions";
import { MAX_AUTHOR, MAX_QUOTE, type InspirationQuote } from "./images";

/** Feuille où l'on écrit une nouvelle citation. */
export function NewQuote({
  open,
  universe,
  onOpenChange,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Univers où la ranger. */
  universe: string | null;
  onAdded: () => void;
}) {
  return (
    <Drawer showSwipeHandle open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
        <div className="space-y-6 overflow-y-auto overscroll-contain px-6 pt-6 pb-safe-6">
          <div>
            <DrawerTitle>Nouvelle citation</DrawerTitle>
            <DrawerDescription>Une phrase lue, entendue, ou de toi.</DrawerDescription>
          </div>
          <QuoteForm
            universe={universe}
            onDone={() => {
              onOpenChange(false);
              onAdded();
            }}
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

export function QuoteForm({
  item,
  universe = null,
  onDone,
}: {
  item?: InspirationQuote;
  universe?: string | null;
  onDone: () => void;
}) {
  const fieldId = useId();
  // Le même identifiant à chaque essai : après une coupure, la citation n'est pas en double.
  const [id] = useState(() => item?.id ?? crypto.randomUUID());
  const [quote, setQuote] = useState(item?.quote ?? "");
  const [author, setAuthor] = useState(item?.author ?? "");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quote.trim()) {
      setError("Écris d'abord ta citation.");
      return;
    }
    setError("");
    startTransition(async () => {
      const result = await saveQuote({ id, quote, author, universe }).catch(() => null);
      if (!result?.ok) {
        setError(result?.error ?? OFFLINE);
        return;
      }
      toast.success(item ? "Citation enregistrée." : "Citation ajoutée.");
      onDone();
    });
  }

  return (
    <form onSubmit={save} noValidate className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-quote`}>Citation</Label>
        <Textarea
          id={`${fieldId}-quote`}
          value={quote}
          onChange={(event) => setQuote(event.target.value)}
          maxLength={MAX_QUOTE}
          aria-describedby={`${fieldId}-hint ${fieldId}-error`}
          className="font-display text-lg/7 italic"
        />
        <p id={`${fieldId}-hint`} className="text-sm text-muted-foreground">
          Bloom ajoute les guillemets. {MAX_QUOTE} caractères au plus.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${fieldId}-author`}>De qui ? (facultatif)</Label>
        <Input
          id={`${fieldId}-author`}
          value={author}
          onChange={(event) => setAuthor(event.target.value)}
          maxLength={MAX_AUTHOR}
          autoComplete="off"
          enterKeyHint="done"
        />
      </div>
      <p id={`${fieldId}-error`} role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "Un instant…" : item ? "Enregistrer" : "Ajouter la citation"}
      </Button>
    </form>
  );
}
