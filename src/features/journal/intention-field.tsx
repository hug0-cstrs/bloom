"use client";

import { cn } from "cn";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { buttonVariants } from "@/components/ui/button";
import type { LocalDate } from "@/lib/dates";
import type { Draft } from "./drafts";
import { getAbsences, subscribeToLock } from "./lock-store";
import { isBlank, MAX_CONTENT, toEntryText, withIntentions, type EntryText } from "./logic";
import { PaperField } from "@/components/bloom/paper-field";
import { SaveLine } from "@/components/bloom/save-line";
import { useDraft, useEntry } from "./use-entry";

type IntentionProps = { owner: string; id: string; date: LocalDate; exists: boolean };

const BLANK = toEntryText("intention");

export function OpenIntention(props: IntentionProps & { saved: EntryText }) {
  const draft = useDraft(props.owner, props.id);
  return <Field key={draft ? "draft" : "saved"} {...props} draft={draft} />;
}

/**
 * Journal fermé : on peut écrire, mais rien de déjà écrit ne revient à l'écran, brouillon compris.
 * Écrire par-dessus une page qu'on ne voit pas l'effacerait : elle s'ouvre alors depuis le journal.
 */
export function ClosedIntention({ exists, ...page }: IntentionProps) {
  const draft = useDraft(page.owner, page.id);
  // Fixé à l'ouverture : la page qui se crée pendant l'écriture ne retire pas le champ.
  const [existed] = useState(exists);
  // Après une longue absence, ce qui vient d'être écrit se referme aussi, enregistré ou non.
  const [wroteAt, setWroteAt] = useState<number | null>(null);
  const absences = useSyncExternalStore(subscribeToLock, getAbsences, getAbsences);

  if (existed || draft || (wroteAt !== null && wroteAt !== absences)) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-muted-foreground">
          Tes intentions sont déjà dans ton journal. Ouvre-le pour les relire ou les compléter.
        </p>
        <Link href={`/journal/${page.id}`} className={cn(buttonVariants({ variant: "secondary" }))}>
          Ouvrir ma page
        </Link>
      </div>
    );
  }
  return (
    <div data-journal="">
      <Field
        {...page}
        saved={BLANK}
        exists={false}
        draft={null}
        onWrite={() => setWroteAt(getAbsences())}
      />
    </div>
  );
}

function Field({
  exists,
  onWrite,
  ...props
}: IntentionProps & { saved: EntryText; draft: Draft | null; onWrite?: () => void }) {
  const { text, status, error, change } = useEntry({ exists, ...props });
  return (
    <div className="space-y-2">
      <PaperField
        label="Tes intentions pour la semaine"
        value={text.content}
        onChange={(content) => {
          onWrite?.();
          change(withIntentions(text, content));
        }}
        placeholder="Cette semaine, j'ai envie de…"
        maxLength={MAX_CONTENT}
        inset="px-4 py-3"
        className="min-h-32 rounded-2xl border border-input bg-background focus-within:border-ring focus-within:ring-2 focus-within:ring-ring"
      />
      <SaveLine status={status} error={error} hidden={isBlank(text) && !exists} />
      <p className="px-1 text-sm text-muted-foreground">
        Quelques mots suffisent, ils seront gardés dans ton journal.
      </p>
    </div>
  );
}
