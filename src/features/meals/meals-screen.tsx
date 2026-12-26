import { cn } from "cn";
import { BookOpenIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { HomeHeader } from "@/features/home/home-header";
import { getProfile } from "@/features/profile/queries";
import { AddIngredients } from "@/features/shopping/add-ingredients";
import { getShopping } from "@/features/shopping/queries";
import { addLocalDays, formatLongFr, todayLocal, type LocalDate } from "@/lib/dates";
import {
  FIRST_DAY,
  LAST_DAY,
  readWeek,
  recipeName,
  recipesToBuy,
  weekHref,
  weekLabel,
  weekSpan,
} from "./logic";
import { MealWeek } from "./meal-week";
import { getMeals, getRecipes } from "./queries";

/** Sur téléphone, les deux boutons tiennent sur une ligne : sans icône, à toute la largeur. */
const ACTION = "max-sm:grow max-sm:px-4 max-sm:[&_svg]:hidden";

export async function MealsScreen({ searchParams }: Pick<PageProps<"/maison">, "searchParams">) {
  const [{ semaine }, { timeZone }] = await Promise.all([searchParams, getProfile()]);
  const today = todayLocal(timeZone);
  const days = readWeek(semaine, today);
  const [meals, recipes, listed] = await Promise.all([getMeals(days), getRecipes(), getShopping()]);
  const toBuy = recipesToBuy(meals, recipes, today);
  return (
    <>
      <HomeHeader current="Repas" overline={formatLongFr(today)} />
      <WeekNav days={days} today={today} />
      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href="/maison/recettes"
          className={buttonVariants({ variant: "outline", className: ["bg-card", ACTION] })}
        >
          <BookOpenIcon aria-hidden="true" />
          Mes recettes
        </Link>
        {toBuy.length > 0 && (
          <AddIngredients
            recipes={toBuy}
            listed={listed.map(({ label }) => label)}
            className={ACTION}
          />
        )}
      </div>
      <div className="mt-4">
        <MealWeek
          key={days[0]}
          days={days}
          meals={meals}
          recipes={recipes.map(recipeName)}
          today={today}
        />
      </div>
    </>
  );
}

function WeekNav({ days, today }: { days: LocalDate[]; today: LocalDate }) {
  const [monday, sunday] = [days[0]!, days.at(-1)!];
  const label = weekLabel(days, today);
  const span = weekSpan(days);
  return (
    <nav aria-label="Semaine" className="flex items-center gap-2">
      <WeekArrow
        href={monday > FIRST_DAY && weekHref(addLocalDays(monday, -7), today)}
        label="Semaine précédente"
        icon={ChevronLeftIcon}
      />
      <div className="min-w-0 flex-1 text-center">
        <h2 className="type-section">{label}</h2>
        {label === span ? (
          <Link
            href="/maison"
            className="relative rounded-full text-sm text-muted-foreground underline underline-offset-4 after:absolute after:-inset-x-3 after:-inset-y-3"
          >
            Revenir à cette semaine
          </Link>
        ) : (
          <p className="text-sm text-muted-foreground">{span}</p>
        )}
      </div>
      <WeekArrow
        href={sunday < LAST_DAY && weekHref(addLocalDays(monday, 7), today)}
        label="Semaine suivante"
        icon={ChevronRightIcon}
      />
    </nav>
  );
}

function WeekArrow({
  href,
  label,
  icon: Icon,
}: {
  href: string | false;
  label: string;
  icon: typeof ChevronLeftIcon;
}) {
  // Garde l'alignement au bout du calendrier.
  if (!href) return <span aria-hidden="true" className="size-11 shrink-0" />;
  return (
    <Link
      href={href}
      aria-label={label}
      scroll={false}
      className={cn(
        buttonVariants({ variant: "ghost", size: "icon" }),
        "bg-glass shadow-soft backdrop-blur-xl",
      )}
    >
      <Icon aria-hidden="true" className="size-5" />
    </Link>
  );
}

export function MealsSkeleton() {
  return (
    <>
      <HomeHeader current="Repas" overline={<Skeleton className="h-4 w-40" />} />
      <SkeletonGroup>
        <Skeleton className="mx-auto h-12 w-44 rounded-full" />
        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          {[0, 1, 2, 3].map((day) => (
            <Skeleton key={day} className="h-38 rounded-3xl" />
          ))}
        </div>
      </SkeletonGroup>
    </>
  );
}
