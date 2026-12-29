import { notFound } from "next/navigation";
import { MoonPhase } from "@/components/bloom/moon-phase";
import { SkeletonGroup } from "@/components/bloom/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { getMood } from "@/features/checkins/queries";
import { getDrawnCard } from "@/features/grimoire/queries";
import { getProfile } from "@/features/profile/queries";
import { requireUser } from "@/lib/auth/session";
import { formatLongFr, todayLocal } from "@/lib/dates";
import { moonOn } from "@/lib/moon";
import { EntryEditor } from "./entry-editor";
import { toEntryType } from "./entry-types";
import { toEntryText } from "./logic";
import { getEntry, getKeywords } from "./queries";
import { EntryIdSchema } from "./schemas";

/**
 * Une adresse encore inconnue est une page neuve, créée à la première phrase. Celle d'un tirage
 * porte déjà le nom de sa carte (D69).
 */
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

  const [entry, knownKeywords, card] = await Promise.all([
    getEntry(id),
    getKeywords(),
    getDrawnCard(id),
  ]);
  const today = todayLocal(timeZone);
  const date = entry?.date ?? card?.date ?? today;
  const blank = card
    ? toEntryText("tirage", { title: card.title })
    : toEntryText(toEntryType(type));
  const moon = moonOn(date, timeZone);
  const year = date.slice(0, 4) === today.slice(0, 4) ? "" : ` ${date.slice(0, 4)}`;

  return (
    <EntryEditor
      key={id}
      owner={userId}
      id={id}
      date={date}
      saved={entry?.text ?? blank}
      question={card?.question}
      exists={entry !== null}
      favorite={entry?.favorite ?? false}
      photos={entry?.photos ?? []}
      knownKeywords={knownKeywords}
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
    </div>
  );
}
