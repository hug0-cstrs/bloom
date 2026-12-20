import type { Metadata } from "next";
import { Suspense } from "react";
import { PlayerSkeleton, RoutinePlayerScreen } from "@/features/routines/player-screen";

export const metadata: Metadata = { title: "Routine" };

export default function RoutinePlayerPage({ params }: PageProps<"/routines/[id]/lecture">) {
  return (
    <Suspense fallback={<PlayerSkeleton />}>
      <RoutinePlayerScreen params={params} />
    </Suspense>
  );
}
