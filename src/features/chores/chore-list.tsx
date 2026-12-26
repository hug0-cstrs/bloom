"use client";

import { PlusIcon } from "lucide-react";
import { startTransition, useId, useOptimistic, useRef, useState, type ReactNode } from "react";
import { BloomCard } from "@/components/bloom/card";
import { CheckRow } from "@/components/bloom/check-row";
import { Fold } from "@/components/bloom/fold";
import { EmptyState } from "@/components/bloom/layout";
import { UndoNotice } from "@/components/bloom/undo-notice";
import { Button } from "@/components/ui/button";
import { formatDayMonthFr, type LocalDate } from "@/lib/dates";
import { succeeds } from "@/lib/notify";
import { useRemoval } from "@/lib/use-removal";
import { deleteChore, saveChore, setChoreDone } from "./actions";
import { ChoreSheet } from "./chore-sheet";
import { choreIdeas, EVERY_LABELS, isDue, nextOn, type Chore } from "./logic";

type Change = { add: Chore } | { id: string; lastDoneOn: LocalDate | null };

/**
 * Les tâches du moment, puis les autres. `plain` : dans une étape de routine, seulement celles du
 * moment. Donne-lui `key={today}` : ce qui a été coché hier ne la concerne plus.
 */
export function ChoreList({
  chores,
  today,
  plain = false,
}: {
  chores: Chore[];
  today: LocalDate;
  plain?: boolean;
}) {
  const [sheet, setSheet] = useState<{ chore: Chore | null; open: boolean }>({
    chore: null,
    open: false,
  });
  /** Dernière fois, avant une coche faite ici : décocher la rend, et la ligne ne change pas de place. */
  const [before, setBefore] = useState<Record<string, LocalDate | null>>({});
  const [startedEmpty] = useState(chores.length === 0);
  const [shown, change] = useOptimistic(chores, (current, next: Change) =>
    "add" in next
      ? [...current, next.add]
      : current.map((chore) =>
          chore.id === next.id ? { ...chore, lastDoneOn: next.lastDoneOn } : chore,
        ),
  );
  const { removed, pending, remove, undo } = useRemoval<Chore>({
    onRemove: ({ id }) => deleteChore({ id }),
    onRestore: (chore) => saveChore(chore),
  });

  const isNow = (chore: Chore) =>
    chore.lastDoneOn === today
      ? isDue({ ...chore, lastDoneOn: before[chore.id] ?? null }, today)
      : isDue(chore, today);
  const now = shown.filter(isNow);
  const later = shown
    .filter((chore) => !isNow(chore))
    .map((chore) => {
      const lastDoneOn = chore.lastDoneOn === today ? before[chore.id]! : chore.lastDoneOn;
      return { chore, next: nextOn({ ...chore, lastDoneOn })! };
    })
    .toSorted((a, b) => a.next.localeCompare(b.next));

  function check(chore: Chore, done: boolean) {
    const lastDoneOn = done ? today : (before[chore.id] ?? null);
    if (done) setBefore((current) => ({ ...current, [chore.id]: chore.lastDoneOn }));
    startTransition(async () => {
      change({ id: chore.id, lastDoneOn });
      await succeeds(setChoreDone({ id: chore.id, doneOn: lastDoneOn }));
    });
  }

  function add(chore: Pick<Chore, "id" | "title" | "every">) {
    startTransition(async () => {
      change({ add: { ...chore, lastDoneOn: null, createdAt: "" } });
      await succeeds(saveChore(chore));
    });
  }

  const row = (chore: Chore, detail: string) => (
    <CheckRow
      key={chore.id}
      label={chore.title}
      detail={chore.lastDoneOn === today ? "Fait aujourd'hui" : detail}
      checked={chore.lastDoneOn === today}
      // Pas encore enregistrée : la base ne la connaît pas encore.
      disabled={chore.createdAt === ""}
      onCheck={(done) => check(chore, done)}
      onEdit={plain ? undefined : () => setSheet({ chore, open: true })}
    />
  );
  const nowRows = now.map((chore) => row(chore, EVERY_LABELS[chore.every]));
  const ideas = <Ideas chores={shown} onAdd={add} />;

  if (plain) {
    return (
      <div className="space-y-4">
        {now.length > 0 ? (
          <ul className="divide-y divide-border/60">{nowRows}</ul>
        ) : (
          <p className="text-muted-foreground">
            {shown.length > 0
              ? "Rien à faire en ce moment. Profite de ta maison."
              : "Choisis ce qui revient chez toi, Bloom s'en souviendra."}
          </p>
        )}
        {startedEmpty && ideas}
      </div>
    );
  }

  return (
    <>
      <UndoNotice
        text={removed && "Tâche supprimée."}
        pending={pending}
        onUndo={removed ? undo : undefined}
      />
      <div className="space-y-6">
        {shown.length === 0 ? (
          <BloomCard>
            <EmptyState
              title="Une maison légère"
              description="Note ce qui revient chez toi : Bloom te dit quand c'est le moment, sans te presser."
              illustration="inspiration-tasse"
            />
          </BloomCard>
        ) : (
          <div className="grid items-start gap-x-3 gap-y-6 lg:grid-cols-2">
            <Section title="C'est le moment">
              {now.length > 0 ? (
                <ul className="divide-y divide-border/60">{nowRows}</ul>
              ) : (
                <p className="py-3 pr-3 text-muted-foreground">
                  Rien à faire en ce moment. Profite de ta maison.
                </p>
              )}
            </Section>
            {later.length > 0 && (
              <Section title="Plus tard">
                <ul className="divide-y divide-border/60">
                  {later.map(({ chore, next }) =>
                    row(chore, `${EVERY_LABELS[chore.every]} · vers le ${formatDayMonthFr(next)}`),
                  )}
                </ul>
              </Section>
            )}
          </div>
        )}
        <Button
          variant="outline"
          size="lg"
          aria-haspopup="dialog"
          onClick={() => setSheet({ chore: null, open: true })}
          className="w-full bg-card"
        >
          <PlusIcon aria-hidden="true" />
          Ajouter une tâche
        </Button>
        {choreIdeas(shown).length > 0 && (
          <Fold title="Quelques idées" open={startedEmpty}>
            {ideas}
          </Fold>
        )}
      </div>
      <ChoreSheet
        {...sheet}
        onOpenChange={(open) => setSheet((current) => ({ ...current, open }))}
        onRemove={remove}
      />
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="font-sans type-overline">
        {title}
      </h2>
      <BloomCard className="mt-3 py-2 pr-2">{children}</BloomCard>
    </section>
  );
}

function Ideas({
  chores,
  onAdd,
}: {
  chores: Chore[];
  onAdd: (chore: Pick<Chore, "id" | "title" | "every">) => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  // Une idée garde son identifiant : la toucher à nouveau après une coupure ne la double pas.
  const [ids] = useState(() => new Map<string, string>());

  return (
    <ul
      ref={list}
      tabIndex={-1}
      aria-label="Idées de tâches"
      className="flex flex-wrap gap-2 outline-none"
    >
      {choreIdeas(chores).map(({ title, every }) => (
        <li key={title}>
          <Button
            variant="outline"
            onClick={() => {
              const id = ids.get(title) ?? crypto.randomUUID();
              ids.set(title, id);
              // Le bouton disparaît : le focus reste dans la liste.
              list.current?.focus();
              onAdd({ id, title, every });
            }}
            className="bg-card px-4 font-normal"
          >
            <PlusIcon aria-hidden="true" className="size-4" />
            {title}
            <span className="sr-only">, {EVERY_LABELS[every].toLowerCase()}</span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
