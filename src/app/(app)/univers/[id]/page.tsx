import type { Metadata } from "next";
import { Suspense } from "react";
import { UniverseScreen, UniverseSkeleton } from "@/features/universes/universe-screen";

export const metadata: Metadata = { title: "Mon univers" };

export default function UniversePage({ params }: PageProps<"/univers/[id]">) {
  return (
    <Suspense fallback={<UniverseSkeleton />}>
      <UniverseScreen params={params} />
    </Suspense>
  );
}
