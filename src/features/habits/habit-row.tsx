"use client";

import Link from "next/link";
import { startTransition, useId, useOptimistic, useState } from "react";
import { BloomCard } from "@/components/bloom/card";
import { Counter } from "@/components/bloom/counter";
import { HabitChip } from "@/components/bloom/habit-chip";
import { EmptyState } from "@/components/bloom/layout";
import { Button, buttonVariants } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import type { LocalDate } from "@/lib/dates";
import { addToHabit } from "./add";
import { HabitIcon } from "./icons";
import { clampValue, MAX_VALUE } from "./logic";
import type { Habit } from "./queries";
import { TapUndo } from "./tap-undo";

/** Habitudes du jour : un tap ajoute 1 et propose d'annuler, un appui long ouvre le détail. */
export function HabitRow({
  date,
  habits,
  title = "Mes rituels",
}: {
  date: LocalDate;
  habits: Habit[];
  title?: string;
}) {
  const titleId = useId();
  const [openId, setOpenId] = useState<string | null>(null);
  // Garde le contenu de la feuille pendant qu'elle se referme.
  const [detailId, setDetailId] = useState<string | null>(null);
  const [shown, add] = useOptimistic(
    habits,
    (current, { id, delta }: { id: string; delta: number }) =>
      current.map((habit) =>
        habit.id === id ? { ...habit, value: clampValue(habit.value + delta) } : habit,
      ),
  );
  /** Habitude du dernier tap, tant qu'il peut s'annuler. */
  const [tappedId, setTappedId] = useState<string | null>(null);
  const tapped = shown.find((habit) => habit.id === tappedId);
  const detail = shown.find((habit) => habit.id === detailId);

  function change(habit: Habit, delta: number) {
    startTransition(async () => {
      add({ id: habit.id, delta });
      if (!(await addToHabit(habit, date, delta))) setTappedId(null);
    });
  }

  function tap(habit: Habit) {
    setTappedId(habit.id);
    change(habit, 1);
  }

  function undo() {
    setTappedId(null);
    if (tapped) change(tapped, -1);
  }

  function open(habit: Habit) {
    setTappedId(null);
    setDetailId(habit.id);
    setOpenId(habit.id);
  }

  return (
    <section aria-labelledby={titleId} className="min-w-0">
      <h2 id={titleId} className="mt-2 font-sans type-overline">
        {title}
      </h2>
      <TapUndo habit={tapped} onUndo={undo}>
        Touche pour ajouter, appuie longtemps pour corriger.
      </TapUndo>
      <ul className="-mx-5 flex snap-x scroll-px-5 scrollbar-none gap-3 overflow-x-auto px-5 pt-1 pb-6 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
        {shown.map((habit) => {
          return (
            // `relative` : sinon les textes masqués sortent de la rangée et élargissent la page.
            <li key={habit.id} className="relative flex shrink-0 snap-start items-center gap-2">
              <HabitChip
                name={habit.name}
                value={habit.value}
                target={habit.target}
                unit={habit.unit}
                color={habit.color}
                icon={<HabitIcon icon={habit.icon} className="size-5" />}
                // Une habitude à faire une fois ne se compte pas deux fois par mégarde.
                onAdd={() => (habit.target === 1 && habit.value >= 1 ? open(habit) : tap(habit))}
                onDetail={() => open(habit)}
              />
            </li>
          );
        })}
      </ul>
      <Drawer
        showSwipeHandle
        open={openId !== null}
        onOpenChange={(next) => !next && setOpenId(null)}
      >
        <DrawerContent className="mx-auto max-w-md data-[swipe-direction=down]:rounded-t-4xl">
          {detail && (
            <div className="space-y-6 px-6 pt-6 pb-safe-6">
              <div className="text-center">
                <DrawerTitle>{detail.name}</DrawerTitle>
                <DrawerDescription>
                  Objectif du jour : {detail.target} {detail.unit ?? "fois"}
                </DrawerDescription>
              </div>
              <Counter
                label={detail.name}
                value={detail.value}
                goal={detail.target}
                max={MAX_VALUE}
                decreaseLabel="Retirer 1"
                increaseLabel="Ajouter 1"
                onValueChange={(next) => change(detail, next - detail.value)}
                className="mx-auto max-w-64"
              />
              {/* Chaque + ou − est déjà enregistré : « Terminé » ne fait que fermer. */}
              <div className="space-y-2">
                <Button size="lg" className="w-full" onClick={() => setOpenId(null)}>
                  Terminé
                </Button>
                {/* Même hauteur dans les deux cas : le compteur ne bouge pas sous le doigt. */}
                <div className="grid min-h-12 place-items-center">
                  {detail.value < detail.target ? (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        change(detail, detail.target - detail.value);
                        setOpenId(null);
                      }}
                    >
                      J&apos;ai atteint mon objectif
                    </Button>
                  ) : (
                    <p className="text-sm text-muted-foreground">Objectif du jour atteint</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </DrawerContent>
      </Drawer>
    </section>
  );
}

export function NoHabits() {
  return (
    <BloomCard>
      <EmptyState
        title="Ton jardin attend ses premières graines."
        illustration="jardin-fleurs"
        action={
          <Link href="/suivi/habitudes/nouvelle" className={buttonVariants()}>
            Créer une habitude
          </Link>
        }
      />
    </BloomCard>
  );
}
