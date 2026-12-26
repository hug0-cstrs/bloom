import type { Metadata } from "next";
import { Suspense } from "react";
import { InspirationScreen, InspirationSkeleton } from "@/features/inspiration/inspiration-screen";

export const metadata: Metadata = { title: "Inspiration" };

export default function InspirationPage({ searchParams }: PageProps<"/inspiration">) {
  return (
    <Suspense fallback={<InspirationSkeleton />}>
      <InspirationScreen searchParams={searchParams} />
    </Suspense>
  );
}
