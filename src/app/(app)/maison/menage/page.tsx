import type { Metadata } from "next";
import { Suspense } from "react";
import { ChoresScreen, ChoresSkeleton } from "@/features/chores/chores-screen";

export const metadata: Metadata = { title: "Mon ménage" };

export default function ChoresPage() {
  return (
    <Suspense fallback={<ChoresSkeleton />}>
      <ChoresScreen />
    </Suspense>
  );
}
