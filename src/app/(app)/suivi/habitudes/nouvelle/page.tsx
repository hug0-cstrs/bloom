import type { Metadata } from "next";
import { Suspense } from "react";
import { HabitEditorSkeleton, NewHabit } from "@/features/habits/habit-editor";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Nouvelle habitude" };

async function Guarded() {
  await requireUser();
  return <NewHabit />;
}

export default function NewHabitPage() {
  return (
    <Suspense fallback={<HabitEditorSkeleton title="Nouvelle habitude" />}>
      <Guarded />
    </Suspense>
  );
}
