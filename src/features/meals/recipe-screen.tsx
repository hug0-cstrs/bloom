import { notFound } from "next/navigation";
import { BackLink } from "@/components/bloom/back-link";
import { BloomCard } from "@/components/bloom/card";
import { ScreenHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { AddIngredients } from "@/features/shopping/add-ingredients";
import { getShopping } from "@/features/shopping/queries";
import { ingredientList } from "./logic";
import { getRecipe } from "./queries";
import { EditRecipe, FavoriteRecipe } from "./recipe-tools";

const back = <BackLink href="/maison/recettes">Mes recettes</BackLink>;

export async function RecipeScreen({ params }: Pick<PageProps<"/maison/recettes/[id]">, "params">) {
  const { id } = await params;
  const [recipe, listed] = await Promise.all([getRecipe(id), getShopping()]);
  if (!recipe) notFound();
  const ingredients = ingredientList(recipe.ingredients);
  return (
    <>
      <ScreenHeader
        overline={back}
        title={<span className="wrap-anywhere">{recipe.title}</span>}
        action={
          <div className="flex gap-2">
            <FavoriteRecipe recipe={recipe} className="bg-glass shadow-soft backdrop-blur-xl" />
            <EditRecipe recipe={recipe} />
          </div>
        }
      />
      <div className="grid items-start gap-4 lg:grid-cols-[2fr_3fr]">
        <BloomCard>
          <h2 className="type-section">Ingrédients</h2>
          {ingredients.length > 0 ? (
            <>
              <ul className="mt-3 mb-4 divide-y divide-border/60">
                {ingredients.map((line, index) => (
                  <li key={index} className="py-2 wrap-anywhere">
                    {line}
                  </li>
                ))}
              </ul>
              <AddIngredients
                recipes={[{ id, title: recipe.title, times: 1, ingredients }]}
                listed={listed.map(({ label }) => label)}
              />
            </>
          ) : (
            <p className="mt-2 text-muted-foreground">Pas encore notés.</p>
          )}
        </BloomCard>
        <BloomCard>
          <h2 className="type-section">Préparation</h2>
          <p
            className={
              recipe.preparation
                ? "mt-3 leading-relaxed wrap-anywhere whitespace-pre-line"
                : "mt-2 text-muted-foreground"
            }
          >
            {recipe.preparation || "Pas encore notée."}
          </p>
        </BloomCard>
      </div>
    </>
  );
}

export function RecipeSkeleton() {
  return (
    <>
      <ScreenHeader overline={back} title={<Skeleton className="h-9 w-56" />} />
      <SkeletonGroup className="grid items-start gap-4 lg:grid-cols-[2fr_3fr]">
        <Skeleton className="h-56 rounded-3xl" />
        <Skeleton className="h-56 rounded-3xl" />
      </SkeletonGroup>
    </>
  );
}
