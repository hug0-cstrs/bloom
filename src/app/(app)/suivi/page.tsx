import type { Metadata } from "next";
import { Suspense } from "react";
import { TrackingScreen, TrackingSkeleton } from "@/features/habits/tracking-screen";

export const metadata: Metadata = { title: "Mon suivi" };

export default function TrackingPage() {
  return (
    <Suspense fallback={<TrackingSkeleton />}>
      <TrackingScreen />
    </Suspense>
  );
}
