import { cn } from "cn";
import { BloomCard } from "@/components/bloom/card";
import { SectionHeader } from "@/components/bloom/layout";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getProfile } from "@/features/profile/queries";
import { formatTimeFr, todayLocal } from "@/lib/dates";
import type { PlanItem } from "./logic";
import { getDayPlan } from "./queries";

/** À rendre sous `<Suspense>`. */
export async function DayPlan() {
  const { timeZone } = await getProfile();
  return <DayPlanCard items={await getDayPlan(todayLocal(timeZone))} />;
}

export function DayPlanCard({ items }: { items: PlanItem[] }) {
  return (
    <BloomCard>
      <SectionHeader title="Planning du jour" href="/planning" />
      {items.length === 0 ? (
        <p className="mt-1 text-muted-foreground">Journée libre comme l’air.</p>
      ) : (
        <ol className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.id} className="flex gap-3">
              <span className="w-14 shrink-0 pt-3 text-sm text-muted-foreground tabular-nums">
                {item.time ? (
                  formatTimeFr(item.time)
                ) : (
                  <span className="sr-only">Sans horaire</span>
                )}
              </span>
              <div
                className={cn(
                  "min-w-0 flex-1 rounded-2xl border border-l-4 border-border/60 bg-background/40 px-3 py-2.5",
                  item.kind === "task" ? "border-l-gold" : "border-l-orchid",
                )}
              >
                <p
                  className={cn(
                    "text-sm font-semibold wrap-break-word",
                    item.done && "text-muted-foreground line-through",
                  )}
                >
                  {item.title}
                </p>
                <p className="text-xs text-muted-foreground">
                  {item.detail}
                  {item.done && <span className="sr-only">, accomplie</span>}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </BloomCard>
  );
}

export function DayPlanSkeleton() {
  return (
    <SkeletonGroup>
      <BloomCard>
        <Skeleton className="h-7 w-40" />
        <div className="mt-4 space-y-3">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex gap-3">
              <Skeleton className="mt-3 h-4 w-14 shrink-0" />
              <Skeleton className="h-14.5 flex-1 rounded-2xl" />
            </div>
          ))}
        </div>
      </BloomCard>
    </SkeletonGroup>
  );
}
