import type { Metadata } from "next";
import { Suspense } from "react";
import { RoutinesScreen, RoutinesSkeleton } from "@/features/routines/routines-screen";

export const metadata: Metadata = { title: "Mes routines" };

export default function RoutinesPage() {
  return (
    <Suspense fallback={<RoutinesSkeleton />}>
      <RoutinesScreen />
    </Suspense>
  );
}
