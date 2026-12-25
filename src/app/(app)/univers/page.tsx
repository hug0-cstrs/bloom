import type { Metadata } from "next";
import { Suspense } from "react";
import { UniversesScreen, UniversesSkeleton } from "@/features/universes/universes-screen";

export const metadata: Metadata = { title: "Mes univers" };

export default function UniversesPage() {
  return (
    <Suspense fallback={<UniversesSkeleton />}>
      <UniversesScreen />
    </Suspense>
  );
}
