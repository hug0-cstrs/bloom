import type { Metadata } from "next";
import { Suspense } from "react";
import { TrackingScreen, TrackingSkeleton } from "@/features/tracking/tracking-screen";

export const metadata: Metadata = { title: "Mon suivi" };

export default function TrackingPage({ searchParams }: PageProps<"/suivi">) {
  return (
    <Suspense fallback={<TrackingSkeleton />}>
      <TrackingScreen searchParams={searchParams} />
    </Suspense>
  );
}
