import type { Metadata } from "next";
import { Suspense } from "react";
import { GardenScreen, GardenSkeleton } from "@/features/garden/garden-screen";

export const metadata: Metadata = { title: "Mon jardin Bloom" };

export default function GardenPage() {
  return (
    <Suspense fallback={<GardenSkeleton />}>
      <GardenScreen />
    </Suspense>
  );
}
