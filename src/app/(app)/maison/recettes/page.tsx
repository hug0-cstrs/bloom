import type { Metadata } from "next";
import { Suspense } from "react";
import { RecipesScreen, RecipesSkeleton } from "@/features/meals/recipes-screen";

export const metadata: Metadata = { title: "Mes recettes" };

export default function RecipesPage() {
  return (
    <Suspense fallback={<RecipesSkeleton />}>
      <RecipesScreen />
    </Suspense>
  );
}
