"use client";

import {
  BookOpenIcon,
  DumbbellIcon,
  GlassWaterIcon,
  SparklesIcon,
  SproutIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { startTransition, useId, useOptimistic, useState } from "react";
import { toast } from "sonner";
import { BloomCard } from "@/components/bloom/card";
import { Counter } from "@/components/bloom/counter";
import { HabitChip } from "@/components/bloom/habit-chip";
import { EmptyState } from "@/components/bloom/layout";
import { Button, buttonVariants } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import type { LocalDate } from "@/lib/dates";
import { succeeds } from "@/lib/notify";
import { incrementHabit } from "./actions";
import { clampValue, MAX_VALUE, reachesGoal } from "./logic";
import type { Habit } from "./queries";

const ICONS: Record<string, LucideIcon> = {
  "glass-water": GlassWaterIcon,
  "book-open": BookOpenIcon,
  sparkles: SparklesIcon,
  dumbbell: DumbbellIcon,
};

/** Habitudes du jour : un tap ajoute 1, un appui long ouvre le détail. */
export function HabitRow({ date, habits }: { date: LocalDate; habits: Habit[] }) {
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
  const detail = shown.find((habit) => habit.id === detailId);

  function change(habit: Habit, delta: number) {
    startTransition(async () => {
      add({ id: habit.id, delta });
      const saved = await succeeds(incrementHabit({ id: habit.id, date, delta }));
      if (saved && reachesGoal(habit.value, delta, habit.target)) {
        toast.success("Une fleur de plus dans ton jardin 🌸");
      }
    });
  }

  function open(habit: Habit) {
    setDetailId(habit.id);
    setOpenId(habit.id);
  }

  return (
    <section aria-labelledby={titleId} className="min-w-0 lg:col-span-2">
      <h2 id={titleId} className="mt-2 font-sans type-overline">
        Mes rituels
      </h2>
      <ul className="-mx-5 flex snap-x scroll-px-5 scrollbar-none gap-3 overflow-x-auto px-5 pt-3 pb-6 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
        {shown.map((habit) => {
          const Icon = ICONS[habit.icon ?? ""] ?? SproutIcon;
          return (
            // `relative` : sinon les textes masqués sortent de la rangée et élargissent la page.
            <li key={habit.id} className="relative flex shrink-0 snap-start items-center gap-2">
              <HabitChip
                name={habit.name}
                value={habit.value}
                target={habit.target}
                unit={habit.unit}
                color={habit.color}
                icon={<Icon strokeWidth={1.5} className="size-5" />}
                // Une habitude à faire une fois ne se compte pas deux fois par mégarde.
                onAdd={() =>
                  habit.target === 1 && habit.value >= 1 ? open(habit) : change(habit, 1)
                }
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
              <Button
                size="lg"
                className="w-full"
                onClick={() => {
                  if (detail.value < detail.target) change(detail, detail.target - detail.value);
                  setOpenId(null);
                }}
              >
                {detail.value < detail.target ? "Objectif atteint" : "Fermer"}
              </Button>
            </div>
          )}
        </DrawerContent>
      </Drawer>
    </section>
  );
}

export function NoHabits() {
  return (
    <BloomCard className="lg:col-span-2">
      <EmptyState
        title="Ton jardin attend ses premières graines."
        illustration="jardin-fleurs"
        action={
          <Link href="/suivi" className={buttonVariants()}>
            Créer une habitude
          </Link>
        }
      />
    </BloomCard>
  );
}
