import type { Metadata } from "next";
import { Suspense } from "react";
import { RecipeScreen, RecipeSkeleton } from "@/features/meals/recipe-screen";

export const metadata: Metadata = { title: "Recette" };

export default function RecipePage({ params }: PageProps<"/maison/recettes/[id]">) {
  return (
    <Suspense fallback={<RecipeSkeleton />}>
      <RecipeScreen params={params} />
    </Suspense>
  );
}
