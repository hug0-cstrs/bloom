import { notFound } from "next/navigation";
import { MoonPhase } from "@/components/bloom/moon-phase";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getMood } from "@/features/checkins/queries";
import { getProfile } from "@/features/profile/queries";
import { requireUser } from "@/lib/auth/session";
import { formatLongFr, todayLocal } from "@/lib/dates";
import { moonOn } from "@/lib/moon";
import { EntryEditor } from "./entry-editor";
import { toEntryType } from "./entry-types";
import { toEntryText } from "./logic";
import { getEntry } from "./queries";
import { EntryIdSchema } from "./schemas";

/** Une adresse encore inconnue est une page neuve, créée à la première phrase. */
export async function EntryScreen({
  params,
  searchParams,
}: Pick<PageProps<"/journal/[id]">, "params" | "searchParams">) {
  const [{ id }, { type }, { userId }, { timeZone }] = await Promise.all([
    params,
    searchParams,
    requireUser(),
    getProfile(),
  ]);
  if (!EntryIdSchema.safeParse({ id }).success) notFound();

  const entry = await getEntry(id);
  const today = todayLocal(timeZone);
  const date = entry?.date ?? today;
  const moon = moonOn(date, timeZone);
  const year = date.slice(0, 4) === today.slice(0, 4) ? "" : ` ${date.slice(0, 4)}`;

  return (
    <EntryEditor
      key={id}
      owner={userId}
      id={id}
      date={date}
      saved={entry?.text ?? toEntryText(toEntryType(type))}
      exists={entry !== null}
      favorite={entry?.favorite ?? false}
      mood={await getMood(date)}
      day={
        <p className="flex items-center gap-2 text-right type-overline text-muted-foreground">
          {formatLongFr(date)}
          {year}
          <MoonPhase
            illumination={moon.illumination}
            waxing={moon.waxing}
            label={moon.name}
            className="size-5"
          />
        </p>
      }
    />
  );
}

export function EntrySkeleton() {
  return (
    <SkeletonGroup className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-5 pt-safe-4 pb-safe-8 lg:max-w-2xl">
      <Skeleton className="size-11 rounded-full" />
      <div className="flex items-center justify-between gap-3 pt-5">
        <Skeleton className="h-11 w-32 rounded-full" />
        <Skeleton className="h-4 w-36" />
      </div>
      <Skeleton className="mt-8 h-8 w-3/4" />
      <Skeleton className="mt-6 min-h-64 flex-1 rounded-3xl" />
    </SkeletonGroup>
  );
}

/** Le papier crème du carnet, par-dessus le dégradé des autres écrans. */
export function PaperBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-background">
      <div className="absolute inset-0 bg-grain" />
      <Sprig />
    </div>
  );
}

function Sprig() {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="absolute top-0 right-0 size-32 stroke-foreground/50 opacity-60"
    >
      <path d="M120 10C98 22 82 44 74 78M108 0c-4 8-8 14-13 20" />
      <path d="M90 41c10-7 20-5 25 3-9 6-19 5-25-3Z" className="fill-sky" />
      <path d="M81 57c-9-6-18-5-23 2 7 6 17 6 23-2Z" className="fill-mist/50" />
      <g className="fill-orchid/60">
        <circle cx="74" cy="72" r="5.5" />
        <circle cx="82.6" cy="78.2" r="5.5" />
        <circle cx="79.3" cy="88.3" r="5.5" />
        <circle cx="68.7" cy="88.3" r="5.5" />
        <circle cx="65.4" cy="78.2" r="5.5" />
      </g>
      <circle cx="74" cy="81" r="3.4" className="fill-gold" />
    </svg>
  );
}
