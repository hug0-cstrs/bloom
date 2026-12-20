import { BloomCard } from "@/components/bloom/card";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getProfile } from "@/features/profile/queries";
import { partOfDay, todayLocal, type PartOfDay } from "@/lib/dates";
import { MoodPicker } from "./mood-picker";
import { MOOD_IDS } from "./moods";
import { getMood } from "./queries";

const QUESTIONS: Record<PartOfDay, string> = {
  morning: "Comment te sens-tu ce matin ?",
  afternoon: "Comment te sens-tu cet après-midi ?",
  evening: "Comment te sens-tu ce soir ?",
  night: "Comment te sens-tu cette nuit ?",
};

/** À rendre sous `<Suspense>`. */
export async function MoodCard() {
  const { timeZone } = await getProfile();
  const now = new Date();
  const date = todayLocal(timeZone, now);

  return (
    <BloomCard>
      <MoodPicker
        // Un nouveau jour repart d'une carte neuve.
        key={date}
        date={date}
        mood={await getMood(date)}
        question={QUESTIONS[partOfDay(now, timeZone)]}
      />
    </BloomCard>
  );
}

/** Mêmes dimensions que la carte. */
export function MoodCardSkeleton() {
  return (
    <SkeletonGroup className="grid grid-cols-1">
      <BloomCard>
        <div className="@container">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-6 w-60 max-w-full" />
          <div className="mt-4 grid grid-cols-3 gap-2 @md:grid-cols-6">
            {MOOD_IDS.map((id) => (
              <Skeleton key={id} className="h-20 rounded-2xl" />
            ))}
          </div>
        </div>
      </BloomCard>
    </SkeletonGroup>
  );
}
