"use client";

import { BloomCard } from "@/components/bloom/card";
import { SectionHeader } from "@/components/bloom/layout";
import { useTaskSheet } from "@/features/tasks/task-sheet";
import type { PlanItem } from "./logic";
import { PlanList } from "./plan-list";

export function DayPlanCard({ items }: { items: PlanItem[] }) {
  const { openSheet, sheet } = useTaskSheet({ dueDate: null, isPriority: false });

  return (
    <BloomCard>
      <SectionHeader title="Planning du jour" href="/planning" />
      {items.length === 0 ? (
        <p className="mt-1 text-muted-foreground">Journée libre comme l’air.</p>
      ) : (
        <PlanList items={items} onOpen={openSheet} />
      )}
      {sheet}
    </BloomCard>
  );
}
