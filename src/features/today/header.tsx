import { Suspense, type ReactNode } from "react";
import { MoonIcon, SparkleIcon } from "@/components/bloom/icons";
import { ScreenHeader } from "@/components/bloom/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { MySpace } from "@/features/profile/my-space";
import { getProfile } from "@/features/profile/queries";
import { CurrentSky } from "@/features/weather/sky";
import { formatLongFr, partOfDay, todayLocal, type PartOfDay } from "@/lib/dates";

const GREETINGS: Record<PartOfDay, { words: string; comma?: boolean; icon?: ReactNode }> = {
  morning: {
    words: "Bonjour",
    icon: <SparkleIcon className="inline size-7 fill-gold stroke-gold" />,
  },
  afternoon: { words: "Bel après-midi", comma: true },
  evening: { words: "Bonsoir", icon: <MoonIcon className="inline size-7" /> },
  night: { words: "Douce nuit", comma: true },
};

export function Greeting({ moment, name }: { moment: PartOfDay; name: string }) {
  const { words, comma, icon } = GREETINGS[moment];
  return (
    <>
      {name ? `${words}${comma ? "," : ""} ${name}` : words} {icon}
    </>
  );
}

/** À rendre sous `<Suspense>` : l'heure et la date sont celles du fuseau du profil. */
export async function TodayHeader() {
  const { name, timeZone, city } = await getProfile();
  const now = new Date();
  const moment = partOfDay(now, timeZone);

  return (
    <ScreenHeader
      size="display"
      illustration="theme"
      moment={moment}
      ambient
      overline={
        <>
          {formatLongFr(todayLocal(timeZone, now))}
          {/* La ligne est réservée dès qu'une ville est choisie : rien ne bouge à son arrivée. */}
          {city && (
            <p className="h-5 font-sans text-sm/5 font-normal tracking-normal normal-case">
              <Suspense>
                <CurrentSky />
              </Suspense>
            </p>
          )}
        </>
      }
      title={<Greeting moment={moment} name={name} />}
      action={<MySpace />}
    />
  );
}

/** Mêmes dimensions que l'en-tête : rien ne bouge à son arrivée. */
export function TodayHeaderSkeleton() {
  return (
    <ScreenHeader
      size="display"
      overline={<Skeleton className="h-4 w-32" />}
      title={<Skeleton className="h-10 w-3/4" />}
      action={<Skeleton className="size-11 rounded-full" />}
    />
  );
}
