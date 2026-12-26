import type { Metadata } from "next";
import { Suspense } from "react";
import { WorkoutsScreen, WorkoutsSkeleton } from "@/features/workouts/workouts-screen";

export const metadata: Metadata = { title: "Mes séances" };

export default function WorkoutsPage({ searchParams }: PageProps<"/suivi/seances">) {
  return (
    <Suspense fallback={<WorkoutsSkeleton />}>
      <WorkoutsScreen searchParams={searchParams} />
    </Suspense>
  );
}
