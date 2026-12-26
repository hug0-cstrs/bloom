"use client";

import { cn } from "cn";
import { BookOpenIcon, ChevronDownIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { BloomCard } from "@/components/bloom/card";
import { UndoNotice } from "@/components/bloom/undo-notice";
import { formatLongFr, type LocalDate } from "@/lib/dates";
import { useRemoval } from "@/lib/use-removal";
import { deleteMeal, saveMeal } from "./actions";
import { SLOT_LABELS, SLOTS, type Meal, type RecipeName, type Slot } from "./logic";
import { MealSheet, type MealTarget } from "./meal-sheet";

const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Midi et soir de chaque jour, à remplir d'un toucher. */
export function MealWeek({
  days,
  meals,
  recipes,
  today,
  plain = false,
}: {
  days: LocalDate[];
  meals: Meal[];
  recipes: RecipeName[];
  today: LocalDate;
  /** Déjà dans une carte, comme l'étape d'une routine : les jours se suivent simplement. */
  plain?: boolean;
}) {
  const [sheet, setSheet] = useState<{ target: MealTarget | null; open: boolean }>({
    target: null,
    open: false,
  });
  const { removed, pending, remove, undo } = useRemoval<Meal>({
    onRemove: ({ date, slot }) => deleteMeal({ date, slot }),
    onRestore: saveMeal,
  });

  // Semaine en cours : aujourd'hui en premier, les jours passés à portée de main.
  const past = days.includes(today) ? days.filter((date) => date < today) : [];
  const ahead = days.slice(past.length);
  const list = plain ? "space-y-4" : "grid gap-3 lg:grid-cols-2";

  const day = (date: LocalDate) => (
    <li key={date} aria-current={date === today ? "date" : undefined}>
      {plain ? (
        <>
          <DayTitle date={date} today={today} />
          {slots(date)}
        </>
      ) : (
        <BloomCard className="pt-4 pb-2">
          <DayTitle date={date} today={today} />
          {slots(date)}
        </BloomCard>
      )}
    </li>
  );
  const slots = (date: LocalDate) => (
    <ul className="divide-y divide-border/60">
      {SLOTS.map((slot) => {
        const meal = meals.find((item) => item.date === date && item.slot === slot) ?? null;
        return (
          <MealRow
            key={slot}
            date={date}
            slot={slot}
            meal={meal}
            onOpen={() => setSheet({ target: { date, slot, meal }, open: true })}
          />
        );
      })}
    </ul>
  );

  return (
    <>
      <UndoNotice
        text={removed && "Repas retiré."}
        pending={pending}
        onUndo={removed ? undo : undefined}
      />
      <ul className={list}>{ahead.map(day)}</ul>
      {past.length > 0 && (
        <details className="group mt-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-xl text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            Plus tôt cette semaine
            <ChevronDownIcon
              aria-hidden="true"
              className="size-4 transition-transform group-open:rotate-180"
            />
          </summary>
          <ul className={cn(list, "mt-2")}>{past.map(day)}</ul>
        </details>
      )}
      <MealSheet
        {...sheet}
        onOpenChange={(open) => setSheet((current) => ({ ...current, open }))}
        recipes={recipes}
        onRemove={remove}
      />
    </>
  );
}

function DayTitle({ date, today }: { date: LocalDate; today: LocalDate }) {
  return (
    <h3 className="flex items-baseline justify-between gap-3 font-sans text-[0.9375rem] font-semibold">
      <span className="first-letter:uppercase">{formatLongFr(date)}</span>
      {date === today && (
        <span className="text-xs font-normal text-muted-foreground">Aujourd&apos;hui</span>
      )}
    </h3>
  );
}

function MealRow({
  date,
  slot,
  meal,
  onOpen,
}: {
  date: LocalDate;
  slot: Slot;
  meal: Meal | null;
  onOpen: () => void;
}) {
  return (
    <li className="flex items-center gap-1">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={onOpen}
        className={cn(
          "flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl py-2 text-left text-[0.9375rem]",
          FOCUS,
        )}
      >
        <span className="w-9 shrink-0 text-sm text-muted-foreground">{SLOT_LABELS[slot]}</span>
        {meal ? (
          <span className="min-w-0 wrap-anywhere">{meal.title}</span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <PlusIcon aria-hidden="true" className="size-4" />
            Ajouter
          </span>
        )}
        <span className="sr-only">, {formatLongFr(date)}</span>
      </button>
      {meal?.recipeId && (
        <Link
          href={`/maison/recettes/${meal.recipeId}`}
          aria-label={`Voir la recette : ${meal.title}`}
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted",
            FOCUS,
          )}
        >
          <BookOpenIcon aria-hidden="true" strokeWidth={1.5} className="size-5" />
        </Link>
      )}
    </li>
  );
}
