import type { Metadata } from "next";
import { Suspense } from "react";
import { InspirationScreen, InspirationSkeleton } from "@/features/inspiration/inspiration-screen";

export const metadata: Metadata = { title: "Inspiration" };

export default function InspirationPage() {
  return (
    <Suspense fallback={<InspirationSkeleton />}>
      <InspirationScreen />
    </Suspense>
  );
}
