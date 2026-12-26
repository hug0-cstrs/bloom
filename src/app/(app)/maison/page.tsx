import type { Metadata } from "next";
import { Suspense } from "react";
import { MealsScreen, MealsSkeleton } from "@/features/meals/meals-screen";

export const metadata: Metadata = { title: "Maison" };

export default function MealsPage({ searchParams }: PageProps<"/maison">) {
  return (
    <Suspense fallback={<MealsSkeleton />}>
      <MealsScreen searchParams={searchParams} />
    </Suspense>
  );
}
