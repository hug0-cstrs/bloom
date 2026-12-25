import type { Metadata } from "next";
import { Suspense } from "react";
import { ReviewScreen, ReviewSkeleton } from "@/features/review/review-screen";

export const metadata: Metadata = { title: "Mon bilan de la semaine" };

export default function ReviewPage({ searchParams }: PageProps<"/bilan">) {
  return (
    <Suspense fallback={<ReviewSkeleton />}>
      <ReviewScreen searchParams={searchParams} />
    </Suspense>
  );
}
