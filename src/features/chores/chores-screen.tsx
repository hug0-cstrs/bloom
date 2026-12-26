import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { HomeHeader } from "@/features/home/home-header";
import { getProfile } from "@/features/profile/queries";
import { todayLocal, type LocalDate } from "@/lib/dates";
import { ChoreList } from "./chore-list";
import { isDue } from "./logic";
import { getChores } from "./queries";

export async function ChoresScreen() {
  const [chores, { timeZone }] = await Promise.all([getChores(), getProfile()]);
  const today = todayLocal(timeZone);
  const due = chores.filter((chore) => isDue(chore, today)).length;
  return (
    <>
      <HomeHeader
        current="Ménage"
        overline={
          chores.length > 0 &&
          (due === 0 ? "Tout est fait" : `${due} tâche${due > 1 ? "s" : ""} du moment`)
        }
      />
      <ChoreList key={today} chores={chores} today={today} />
    </>
  );
}

/** Étape « Ménage express » d'une routine : les tâches du moment, à cocher sur place. */
export async function ChoresStep({ today }: { today: LocalDate }) {
  return <ChoreList plain chores={await getChores()} today={today} />;
}

export function ChoresSkeleton() {
  return (
    <>
      <HomeHeader current="Ménage" overline={<Skeleton className="h-4 w-36" />} />
      <SkeletonGroup className="grid gap-3 lg:grid-cols-2">
        {[0, 1].map((section) => (
          <Skeleton key={section} className="h-40 rounded-3xl" />
        ))}
      </SkeletonGroup>
    </>
  );
}
