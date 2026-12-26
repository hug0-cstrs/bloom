import Link from "next/link";
import { BackLink } from "@/components/bloom/back-link";
import { BloomCard } from "@/components/bloom/card";
import { EmptyState, ScreenHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { recipeName, type RecipeSummary } from "./logic";
import { getRecipes } from "./queries";
import { AddRecipe, FavoriteRecipe } from "./recipe-tools";

function Header() {
  return (
    <ScreenHeader
      overline={<BackLink href="/maison">Maison</BackLink>}
      title="Mes recettes"
      subtitle="Celles que tu aimes refaire"
    />
  );
}

export async function RecipesScreen() {
  const recipes = await getRecipes();
  return (
    <>
      <Header />
      {recipes.length === 0 ? (
        <BloomCard>
          <EmptyState
            title="Ton carnet de cuisine est vide"
            description="Note un plat que tu aimes : tu le poseras ensuite dans ta semaine d'un toucher."
            illustration="inspiration-tasse"
            action={<AddRecipe />}
          />
        </BloomCard>
      ) : (
        <div className="space-y-5">
          <AddRecipe />
          <ul className="grid gap-3 lg:grid-cols-2">
            {recipes.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function RecipeCard({ recipe }: { recipe: RecipeSummary }) {
  const { id, title } = recipe;
  const ingredients = recipe.ingredients.length;
  return (
    <li>
      <BloomCard className="relative flex items-center gap-2 py-3 pr-3 transition-[scale] duration-200 ease-soft active:scale-98">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg/7 wrap-anywhere">
            {/* Le lien couvre toute la carte, l'étoile reste au-dessus. */}
            <Link
              href={`/maison/recettes/${id}`}
              className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {title}
            </Link>
          </h2>
          {ingredients > 0 && (
            <p className="text-sm text-muted-foreground">
              {ingredients} ingrédient{ingredients > 1 && "s"}
            </p>
          )}
        </div>
        <FavoriteRecipe recipe={recipeName(recipe)} className="relative z-10" />
      </BloomCard>
    </li>
  );
}

export function RecipesSkeleton() {
  return (
    <>
      <Header />
      <SkeletonGroup>
        <Skeleton className="h-12 w-52 rounded-full" />
        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          {[0, 1, 2, 3].map((card) => (
            <Skeleton key={card} className="h-19 rounded-3xl" />
          ))}
        </div>
      </SkeletonGroup>
    </>
  );
}
