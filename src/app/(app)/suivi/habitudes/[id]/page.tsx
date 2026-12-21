import type { Metadata } from "next";
import { Suspense } from "react";
import { EditHabit, HabitEditorSkeleton } from "@/features/habits/habit-editor";

export const metadata: Metadata = { title: "Modifier l'habitude" };

export default function EditHabitPage({ params }: PageProps<"/suivi/habitudes/[id]">) {
  return (
    <Suspense fallback={<HabitEditorSkeleton title="Modifier l'habitude" />}>
      <EditHabit params={params} />
    </Suspense>
  );
}
